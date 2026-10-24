import type { ParsedCsv } from '../../types/csv'

export type Category = 'added' | 'removed' | 'changed' | 'unchanged'
export interface ComparisonConfig {
  keyColumn: string
  comparedColumns: string[]
  trimValues: boolean
}
export interface FieldChange { column: string; oldValue: string; newValue: string }
export interface ComparisonRecord {
  key: string
  category: Category
  oldRow?: string[]
  newRow?: string[]
  changes: FieldChange[]
}
export interface ComparisonResult {
  counts: Record<Category, number>
  records: ComparisonRecord[]
}

export function compareRows(oldFile: ParsedCsv, newFile: ParsedCsv, config: ComparisonConfig, onProgress?: (progress: { phase: string; percent: number }) => void): ComparisonResult {
  const total = 2 * (oldFile.rows.length + newFile.rows.length)
  let processed = 0
  let lastPercent = -1
  function report(phase: string, advance = false) {
    if (advance) processed++
    const percent = total ? Math.floor(processed / total * 100) : 100
    if (percent !== lastPercent) { lastPercent = percent; onProgress?.({ phase, percent }) }
  }
  report('Validating comparison settings')
  const { keyColumn, comparedColumns, trimValues } = config
  const shared = oldFile.headers.filter((header) => newFile.headers.includes(header))
  if (!keyColumn || !shared.includes(keyColumn)) throw new Error('Choose a matching column present in both files.')
  if (!comparedColumns.length) throw new Error('Select at least one column to compare.')
  if (comparedColumns.some((column) => column === keyColumn || !shared.includes(column))) {
    throw new Error('Comparison columns must be shared by both files and different from the matching column.')
  }
  const normalise = (value: string) => trimValues ? value.trim() : value
  function indexFile(file: ParsedCsv, label: string) {
    const index = new Map<string, string[]>()
    const keyPosition = file.headers.indexOf(keyColumn)
    file.rows.forEach((row, position) => {
      const key = normalise(row[keyPosition])
      if (!key.trim()) throw new Error(`${label}: data row ${position + 1} has an empty matching key.`)
      if (index.has(key)) throw new Error(`${label}: duplicate matching key "${key}" at data row ${position + 1}. Choose a unique column or fix the duplicates.`)
      index.set(key, row)
      report(`Indexing ${label.toLowerCase()}`, true)
    })
    return index
  }
  const oldIndex = indexFile(oldFile, 'Old file')
  const newIndex = indexFile(newFile, 'New file')
  const positions = comparedColumns.map((column) => ({
    column, old: oldFile.headers.indexOf(column), next: newFile.headers.indexOf(column),
  }))
  const result: ComparisonResult = { counts: { added: 0, removed: 0, changed: 0, unchanged: 0 }, records: [] }
  function add(record: ComparisonRecord) {
    result.records.push(record)
    result.counts[record.category]++
  }
  for (const [key, oldRow] of oldIndex) {
    report('Comparing matching records', true)
    const newRow = newIndex.get(key)
    if (!newRow) { add({ key, category: 'removed', oldRow, changes: [] }); continue }
    const changes = positions.filter((position) => normalise(oldRow[position.old]) !== normalise(newRow[position.next]))
      .map((position) => ({ column: position.column, oldValue: oldRow[position.old], newValue: newRow[position.next] }))
    add({ key, category: changes.length ? 'changed' : 'unchanged', oldRow, newRow, changes })
  }
  for (const [key, newRow] of newIndex) {
    report('Finding added records', true)
    if (!oldIndex.has(key)) add({ key, category: 'added', newRow, changes: [] })
  }
  return result
}
