import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseCsv, readCsvFile, MAX_FILE_BYTES, MAX_ROWS, MAX_COLUMNS, MAX_CELLS } from '../src/lib/csv/parseCsv.ts'

test('rejects excessive rows, columns and total cells within the byte limit', () => {
  assert.throws(() => parseCsv(Array.from({ length: MAX_COLUMNS + 1 }, (_, i) => `c${i}`).join(',')), /too many columns/)
  assert.throws(() => parseCsv('id\n' + 'x\n'.repeat(MAX_ROWS + 1)), /too many records/)
  const header = Array.from({ length: 100 }, (_, i) => `c${i}`).join(',')
  const row = Array.from({ length: 100 }, () => 'x').join(',')
  assert.throws(() => parseCsv(header + '\n' + (row + '\n').repeat(MAX_CELLS / 100 + 1)), /too many cells/)
})

test('preserves quoted commas, newlines, escaped quotes, Unicode and text IDs', () => {
  const csv = '\uFEFFid,name,note\r\n00123,"Singh, Neha","line one\nline two"\r\n9007199254740993,दीपक,"says ""hello"""\r\n'
  assert.deepEqual(parseCsv(csv), {
    headers: ['id', 'name', 'note'],
    rows: [['00123', 'Singh, Neha', 'line one\nline two'], ['9007199254740993', 'दीपक', 'says "hello"']],
  })
})
test('allows header-only files and skips fully blank records', () => {
  assert.deepEqual(parseCsv('id,name\n\n,\n'), { headers: ['id', 'name'], rows: [] })
})
test('rejects empty, ambiguous, malformed and inconsistent input', () => {
  for (const csv of ['', '\n,\n', 'id,id\n1,2', 'id,\n1,2', 'id,name\n1', 'id,name\n1,2,3', 'id,name\n1,"unclosed']) {
    assert.throws(() => parseCsv(csv))
  }
})
test('preserves whitespace and distinguishes empty cells from missing fields', () => {
  assert.deepEqual(parseCsv('id,name\n1,\n2, Neha '), { headers: ['id', 'name'], rows: [['1', ''], ['2', ' Neha ']] })
  assert.throws(() => parseCsv('id,name\n\n1'), /Record 3/)
})
test('file validation rejects unsupported types, oversized files and invalid UTF-8', async () => {
  await assert.rejects(readCsvFile(new File(['id'], 'test.xlsx')), /\.csv/)
  await assert.rejects(readCsvFile(new File([new Uint8Array(MAX_FILE_BYTES + 1)], 'large.csv')), /2 MB/)
  await assert.rejects(readCsvFile(new File([new Uint8Array([0xff])], 'bad.csv')), /UTF-8/)
  await assert.rejects(readCsvFile(new File(['id\n\0'], 'binary.csv')), /binary/)
  assert.deepEqual(await readCsvFile(new File(['id\n001'], 'valid.CSV')), { headers: ['id'], rows: [['001']] })
})
