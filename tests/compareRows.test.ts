import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compareRows } from '../src/lib/comparison/compareRows.ts'

const oldFile = { headers: ['id', 'status'], rows: [['001', 'pending'], ['002', 'paid'], ['003', 'paid']] }
const newFile = { headers: ['status', 'id'], rows: [['paid', '002'], ['paid', '001'], ['pending', '004']] }
const config = { keyColumn: 'id', comparedColumns: ['status'], trimValues: false }

test('reports monotonic measurable progress and preserves the comparison result', () => {
  const updates: number[] = []
  const result = compareRows(oldFile, newFile, config, ({ percent }) => updates.push(percent))
  assert.deepEqual(result, compareRows(oldFile, newFile, config))
  assert.equal(updates[0], 0)
  assert.equal(updates.at(-1), 100)
  assert.ok(updates.every((value, index) => value >= (updates[index - 1] ?? 0) && value <= 100))
})

test('classifies changes independently of record and column order', () => {
  const result = compareRows(oldFile, newFile, config)
  assert.deepEqual(result.counts, { added: 1, removed: 1, changed: 1, unchanged: 1 })
  assert.deepEqual(result.records[0].changes, [{ column: 'status', oldValue: 'pending', newValue: 'paid' }])
  assert.equal(result.records[0].key, '001')
})
test('validates the matching column and comparison selection', () => {
  assert.throws(() => compareRows(oldFile, newFile, { ...config, keyColumn: 'missing' }), /matching column/)
  assert.throws(() => compareRows(oldFile, newFile, { ...config, comparedColumns: [] }), /at least one/)
  assert.throws(() => compareRows(oldFile, newFile, { ...config, comparedColumns: ['id'] }), /different/)
})
test('rejects duplicate and blank keys in either file', () => {
  for (const rows of [[['1', 'x'], ['1', 'y']], [[' ', 'x']]]) {
    const invalid = { ...oldFile, rows }
    assert.throws(() => compareRows(invalid, newFile, config), /Old file/)
    assert.throws(() => compareRows(oldFile, invalid, config), /New file/)
  }
})
test('trimming is explicit and duplicate detection uses normalised keys', () => {
  const left = { headers: ['id', 'status'], rows: [[' 1 ', ' paid ']] }
  const right = { headers: ['id', 'status'], rows: [['1', 'paid']] }
  assert.equal(compareRows(left, right, config).counts.added, 1)
  assert.equal(compareRows(left, right, { ...config, trimValues: true }).counts.unchanged, 1)
  const duplicate = { ...left, rows: [['1', 'paid'], [' 1 ', 'paid']] }
  assert.throws(() => compareRows(duplicate, right, { ...config, trimValues: true }), /duplicate/)
})
test('handles header-only inputs and compares only selected fields case sensitively', () => {
  assert.deepEqual(compareRows({ ...oldFile, rows: [] }, { ...oldFile, rows: [] }, config).counts, { added: 0, removed: 0, changed: 0, unchanged: 0 })
  assert.equal(compareRows({ ...oldFile, rows: [] }, oldFile, config).counts.added, 3)
  const left = { headers: ['id', 'status', 'note'], rows: [['1', 'PAID', 'a']] }
  const right = { ...left, rows: [['1', 'paid', 'b']] }
  assert.equal(compareRows(left, right, config).records[0].changes.length, 1)
})
