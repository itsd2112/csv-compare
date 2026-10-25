import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import Papa from 'papaparse'

async function samples(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Try an example instead →', exact: true }).nth(0).click()
  await page.getByRole('button', { name: 'Try an example instead →', exact: true }).nth(1).click()
  await page.getByLabel('Matching column', { exact: true }).selectOption('order_id')
}
async function compare(page: Page) {
  await page.getByRole('button', { name: 'Compare files →', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Your comparison', exact: true })).toBeVisible()
}
async function upload(page: Page, side: 'old' | 'new', text: string, name = 'test.csv') {
  await page.getByLabel(`Choose ${side} CSV file`, { exact: true }).setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(text) })
}

test('sample comparison, filters, all four downloads and settings reset', async ({ page }) => {
  await samples(page); await compare(page)
  await expect(page.getByText('Comparison complete.', { exact: false })).toContainText('1 added, 1 removed, 1 changed, and 2 unchanged')
  await page.getByLabel('Show records', { exact: true }).selectOption('changed')
  await expect(page.getByRole('region', { name: 'Comparison results table' }).getByRole('row')).toHaveCount(2)
  const reports = [
    ['Added records ↓', 'added', 2], ['Removed records ↓', 'removed', 2],
    ['Changed fields ↓', 'changed', 2], ['Summary ↓', 'summary', 5],
  ] as const
  for (const [label, kind, lines] of reports) {
    const downloadWait = page.waitForEvent('download')
    await page.getByRole('button', { name: label, exact: true }).click()
    const download = await downloadWait
    expect(download.suggestedFilename()).toBe(`csv-compare-${kind}.csv`)
    const stream = await download.createReadStream()
    const chunks: Buffer[] = []
    for await (const chunk of stream!) chunks.push(Buffer.from(chunk))
    const rows = Papa.parse<string[]>(Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/, '')).data
    expect(rows).toHaveLength(lines)
    if (kind === 'added') expect(rows[1][0]).toBe('00105')
    if (kind === 'changed') expect(rows[1]).toEqual(['00101', 'status', 'pending', 'paid'])
  }
  await page.getByLabel('Ignore leading and trailing spaces in keys and values', { exact: true }).check()
  await expect(page.getByRole('heading', { name: 'Your comparison', exact: true })).toHaveCount(0)
})

test('invalid files, replacement, duplicate keys and clearing', async ({ page }) => {
  await page.goto('/')
  await upload(page, 'old', 'id,name\n1', 'bad.csv')
  await expect(page.getByRole('alert')).toContainText('expected 2')
  await upload(page, 'old', 'id,name\n001,First\n001,Second')
  await upload(page, 'new', 'id,name\n001,New')
  await page.getByLabel('Matching column', { exact: true }).selectOption('id')
  await page.getByRole('button', { name: 'Compare files →', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('duplicate matching key')
  await upload(page, 'old', 'id,name\n001,Old')
  await page.getByLabel('Matching column', { exact: true }).selectOption('id')
  await compare(page)
  await page.getByRole('button', { name: 'Clear new file', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Your comparison', exact: true })).toHaveCount(0)
  await expect(page.getByText('Load both files', { exact: false })).toBeVisible()
})

test('25-record pagination and empty-category export', async ({ page }) => {
  await page.goto('/')
  const text = 'id,value\n' + Array.from({ length: 25 }, (_, i) => `${i},value ${i}`).join('\n')
  await upload(page, 'old', 'id,value\n')
  await upload(page, 'new', text)
  await page.getByLabel('Matching column', { exact: true }).selectOption('id')
  await compare(page)
  await expect(page.getByText('Page 1 of 3', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByText('Page 2 of 3', { exact: false })).toBeVisible()
  await page.getByLabel('Show records', { exact: true }).selectOption('changed')
  await expect(page.getByText('No records in this category.')).toBeVisible()
  const wait = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Changed fields ↓', exact: true }).click()
  const downloaded = await wait
  expect(await downloaded.failure()).toBeNull()
  await expect(page.getByText('prepared with 0 data rows', { exact: false })).toBeVisible()
})

test('cancels delayed sample loading and can retry without stale data', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  await page.route('**/samples/orders.csv', async (route) => { await gate; await route.continue().catch(() => {}) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Try an example instead →', exact: true }).nth(0).click()
  await page.getByRole('button', { name: 'Cancel reading old file', exact: true }).click()
  release()
  await expect(page.getByText('File processing cancelled.', { exact: false })).toBeVisible()
  await upload(page, 'old', 'id,value\n1,retry')
  await expect(page.getByRole('button', { name: 'Clear old file', exact: true })).toBeVisible()
})

test('cancels an actual comparison worker before its script loads, then retries', async ({ page }) => {
  await samples(page)
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  await page.route('**/assets/csv.worker-*.js', async (route) => { await gate; await route.continue().catch(() => {}) })
  await page.getByRole('button', { name: 'Compare files →', exact: true }).click()
  await page.getByRole('button', { name: 'Cancel comparing files', exact: true }).click()
  release()
  await expect(page.getByText('Comparison cancelled.', { exact: false })).toBeVisible()
  await compare(page)
})

test('no selected CSV data leaves the browser and no application storage is used', async ({ page }) => {
  const requests: { url: string; body: string | null }[] = []
  page.on('request', (request) => requests.push({ url: request.url(), body: request.postData() }))
  await page.goto('/')
  await upload(page, 'old', 'id,value\n1,PRIVATE_SENTINEL_4832')
  await upload(page, 'new', 'id,value\n1,updated')
  await page.getByLabel('Matching column', { exact: true }).selectOption('id')
  await compare(page)
  expect(requests.every((request) => new URL(request.url).origin === 'http://127.0.0.1:4173')).toBe(true)
  expect(JSON.stringify(requests)).not.toContain('PRIVATE_SENTINEL_4832')
  expect(requests.every((request) => request.body === null)).toBe(true)
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length, cookies: document.cookie }))).toEqual({ local: 0, session: 0, cookies: '' })
})

test('accessibility, small-screen layout, keyboard skip link and static pages', async ({ page, browserName }) => {
  await page.goto('/')
  // WebKit follows Safari's default preference to skip links during Tab navigation.
  if (browserName === 'webkit') await page.getByRole('link', { name: 'Skip to CSV comparison' }).focus()
  else await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to CSV comparison' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main-content')).toBeFocused()
  await samples(page); await compare(page)
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  for (const path of ['/help.html', '/privacy.html']) {
    const response = await page.goto(path)
    expect(response?.status()).toBe(200)
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('production response headers restrict external scripts and framing', async ({ request }) => {
  const response = await request.get('/')
  expect(response.headers()['content-security-policy']).toContain("worker-src 'self'")
  expect(response.headers()['content-security-policy']).toContain("frame-ancestors 'none'")
  expect(response.headers()['x-content-type-options']).toBe('nosniff')
})

test('cancels report preparation and can download after retry', async ({ page }) => {
  await samples(page); await compare(page)
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  await page.route('**/assets/csv.worker-*.js', async (route) => { await gate; await route.continue().catch(() => {}) })
  await page.getByRole('button', { name: 'Summary ↓', exact: true }).click()
  await page.getByRole('button', { name: 'Cancel exporting report', exact: true }).click()
  release()
  await expect(page.getByText('Export cancelled.', { exact: false })).toBeVisible()
  const wait = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Summary ↓', exact: true }).click()
  expect((await wait).suggestedFilename()).toBe('csv-compare-summary.csv')
})

test('file limits fail clearly and the user can choose another file', async ({ page }) => {
  await page.goto('/')
  await upload(page, 'old', 'id\n' + 'x\n'.repeat(50_001))
  await expect(page.getByRole('alert')).toContainText('too many records')
  await upload(page, 'old', 'id,value\n1,good')
  await expect(page.getByRole('button', { name: 'Clear old file', exact: true })).toBeVisible()
  await upload(page, 'new', 'id,value\n1,no', 'wrong.xlsx')
  await expect(page.getByRole('alert')).toContainText('Choose a .csv file')
})
