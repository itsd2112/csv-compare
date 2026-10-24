import { test } from 'node:test'
import assert from 'node:assert/strict'
import Papa from 'papaparse'
import { buildCsvExport } from '../src/lib/export/buildCsvExport.ts'
import { compareRows } from '../src/lib/comparison/compareRows.ts'

const oldFile = { headers: ['id', 'name', 'note'], rows: [['001', 'Old', 'before'], ['002', 'Removed', 'bye']] }
const newFile = { headers: ['note', 'id', 'name'], rows: [['after', '001', 'New'], ['hello, "world"\nदीपक', '003', 'Added']] }
const result = compareRows(oldFile, newFile, { keyColumn: 'id', comparedColumns: ['name', 'note'], trimValues: false })
const input = { oldFile, newFile, result }
const decode = (csv: string) => Papa.parse<string[]>(csv).data

test('added and removed exports preserve source header order, IDs and quoted values', () => {
  const added = buildCsvExport({ ...input, kind: 'added' })
  assert.deepEqual(decode(added.csv), [newFile.headers, newFile.rows[1]])
  assert.equal(added.rowCount, 1)
  assert.equal(added.fileName, 'csv-compare-added.csv')
  assert.deepEqual(decode(buildCsvExport({ ...input, kind: 'removed' }).csv), [oldFile.headers, oldFile.rows[1]])
})
test('changed report emits one row per field difference with original values', () => {
  const report = buildCsvExport({ ...input, kind: 'changed' })
  assert.equal(report.rowCount, 2)
  assert.deepEqual(decode(report.csv), [
    ['matching_key', 'column', 'old_value', 'new_value'],
    ['001', 'name', 'Old', 'New'], ['001', 'note', 'before', 'after'],
  ])
})
test('summary counts all categories and empty categories export valid headers', () => {
  assert.deepEqual(decode(buildCsvExport({ ...input, kind: 'summary' }).csv), [
    ['category', 'record_count'], ['added', '1'], ['removed', '1'], ['changed', '1'], ['unchanged', '0'],
  ])
  const empty = { counts: { added: 0, removed: 0, changed: 0, unchanged: 0 }, records: [] }
  for (const kind of ['added', 'removed', 'changed'] as const) {
    const report = buildCsvExport({ ...input, result: empty, kind })
    assert.equal(report.rowCount, 0)
    assert.equal(decode(report.csv).length, 1)
  }
})
test('neutralises formula prefixes in headers and data without mutating results', () => {
  const values = ['=SUM(A1)', '+cmd', '-42', '@value', '  =1+1', '\tdata', '\rdata', '\ndata', 'ordinary', '00123', '']
  const file = { headers: ['=header', 'value'], rows: values.map((value, index) => [String(index), value]) }
  const comparison = compareRows({ ...file, rows: [] }, file, { keyColumn: '=header', comparedColumns: ['value'], trimValues: false })
  const before = JSON.stringify({ file, comparison })
  const report = buildCsvExport({ kind: 'added', result: comparison, oldFile: file, newFile: file })
  const rows = decode(report.csv)
  assert.equal(rows[0][0], "'=header")
  values.forEach((value, index) => assert.equal(rows[index + 1][1], index < 8 ? `'${value}` : value))
  assert.equal(report.neutralizedCells, 9)
  assert.equal(JSON.stringify({ file, comparison }), before)
})
test('exports every matching record even when UI pages would contain fewer', () => {
  const file = { headers: ['id', 'value'], rows: Array.from({ length: 25 }, (_, i) => [String(i), `value ${i}`]) }
  const comparison = compareRows({ ...file, rows: [] }, file, { keyColumn: 'id', comparedColumns: ['value'], trimValues: false })
  const report = buildCsvExport({ kind: 'added', result: comparison, oldFile: file, newFile: file })
  assert.equal(report.rowCount, 25)
  assert.equal(decode(report.csv).length, 26)
})
