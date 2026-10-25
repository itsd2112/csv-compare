import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { readdir, mkdir, writeFile } from 'node:fs/promises'
import os from 'node:os'

const port = 4180
const origin = `http://127.0.0.1:${port}`
const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore' })
let browser
try {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error('Benchmark preview server exited.')
    try { if ((await fetch(origin)).ok) break } catch {}
    if (attempt === 99) throw new Error('Benchmark preview server did not start.')
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  const assets = await readdir('dist/assets')
  const workerPath = '/assets/' + assets.find((name) => /^csv\.worker-.*\.js$/.test(name))
  const scenarios = [
    { name: '50000 records', text: 'id,status,amount,note\n' + Array.from({ length: 50_000 }, (_, i) => `${String(i).padStart(6, '0')},pending,500,note_${i}`).join('\n') },
    { name: '250000 cells', text: Array.from({ length: 100 }, (_, i) => i ? `c${i}` : 'id').join(',') + '\n' + Array.from({ length: 2500 }, (_, i) => [String(i), ...Array.from({ length: 99 }, () => 'x')].join(',')).join('\n') },
    { name: 'near byte limit', text: 'id,value\n' + Array.from({ length: 10_000 }, (_, i) => `${i},${'v'.repeat(202)}`).join('\n') },
  ]
  browser = await chromium.launch()
  const results = []
  for (const cpuRate of [1, 4]) {
    const page = await browser.newPage({ viewport: cpuRate === 1 ? { width: 1280, height: 800 } : { width: 390, height: 844 } })
    const session = await page.context().newCDPSession(page)
    await session.send('Emulation.setCPUThrottlingRate', { rate: cpuRate })
    await page.goto(origin)
    for (const scenario of scenarios) {
      const bytes = Buffer.byteLength(scenario.text)
      if (bytes > 2 * 1024 * 1024) throw new Error('Benchmark exceeds published byte limit.')
      const timings = []
      for (let repeat = 0; repeat < 3; repeat++) {
        timings.push(await page.evaluate(async ({ text, workerPath }) => {
          let sequence = 0
          const run = (request) => new Promise((resolve, reject) => {
            const worker = new Worker(workerPath, { type: 'module' })
            const id = ++sequence
            worker.onmessage = ({ data }) => {
              if (data.kind === 'success') { worker.terminate(); resolve(data.data) }
              if (data.kind === 'error') { worker.terminate(); reject(new Error(data.message)) }
            }
            worker.onerror = () => { worker.terminate(); reject(new Error('Benchmark worker failed')) }
            worker.postMessage({ ...request, id })
          })
          let lastTick = performance.now(), maxGap = 0
          const timer = setInterval(() => { const now = performance.now(); maxGap = Math.max(maxGap, now - lastTick); lastTick = now }, 10)
          try {
            const start = performance.now()
            const oldFile = await run({ kind: 'parse', file: new File([text], 'old.csv') })
            const firstParse = performance.now()
            const headerEnd = text.indexOf('\n')
            const changedText = text.slice(0, headerEnd + 1) + text.slice(headerEnd + 1).replaceAll('pending', 'paid').replaceAll(',x', ',y').replaceAll('v', 'w')
            const newFile = await run({ kind: 'parse', file: new File([changedText], 'new.csv') })
            const parsed = performance.now()
            const result = await run({ kind: 'compare', oldFile, newFile, config: { keyColumn: oldFile.headers[0], comparedColumns: oldFile.headers.slice(1), trimValues: false } })
            const compared = performance.now()
            const report = await run({ kind: 'export', input: { kind: 'changed', oldFile, newFile, result } })
            const exported = performance.now()
            maxGap = Math.max(maxGap, exported - lastTick)
            return { parseOldMs: firstParse - start, parseNewMs: parsed - firstParse, compareMs: compared - parsed, exportMs: exported - compared, totalMs: exported - start, maxMainThreadTimerGapMs: maxGap, records: oldFile.rows.length, columns: oldFile.headers.length, changed: result.counts.changed, exportRows: report.rowCount }
          } finally { clearInterval(timer) }
        }, { text: scenario.text, workerPath }))
      }
      const median = (key) => [...timings].sort((a, b) => a[key] - b[key])[1][key]
      const entry = { scenario: scenario.name, bytes, cpuSlowdown: cpuRate, records: timings[0].records, columns: timings[0].columns, medianParseMs: median('parseOldMs'), medianCompareMs: median('compareMs'), medianExportMs: median('exportMs'), medianTotalMs: median('totalMs'), worstMainThreadTimerGapMs: Math.max(...timings.map((value) => value.maxMainThreadTimerGapMs)), timings }
      results.push(entry)
      console.log(JSON.stringify({ ...entry, timings: undefined }))
    }
    await page.close()
  }
  await mkdir('benchmark-results', { recursive: true })
  await writeFile('benchmark-results/latest.json', JSON.stringify({ date: new Date().toISOString(), platform: `${os.platform()} ${os.arch()}`, cpu: os.cpus()[0]?.model, browser: browser.version(), note: 'Three runs per scenario. CPU slowdown is simulation, not a real low-memory phone. Timer gaps include structured clone and event scheduling; worker memory is not measured.', results }, null, 2))
} finally { await browser?.close(); server.kill('SIGTERM') }
