import Papa from 'papaparse'
import type { ParsedCsv } from '../../types/csv'
import type { ComparisonResult } from '../comparison/compareRows'

export type ExportKind = 'added' | 'removed' | 'changed' | 'summary'
export interface ExportInput {
  kind: ExportKind
  result: ComparisonResult
  oldFile: ParsedCsv
  newFile: ParsedCsv
}
export interface CsvExport {
  csv: string
  fileName: string
  rowCount: number
  neutralizedCells: number
}
export interface DownloadArtifact extends Omit<CsvExport, 'csv'> { blob: Blob }

export function buildCsvExport({ kind, result, oldFile, newFile }: ExportInput): CsvExport {
  let headers: string[]
  let rows: string[][]
  if (kind === 'added' || kind === 'removed') {
    headers = kind === 'added' ? newFile.headers : oldFile.headers
    rows = result.records.filter((record) => record.category === kind).map((record) => {
      const row = kind === 'added' ? record.newRow : record.oldRow
      if (!row) throw new Error('The comparison is incomplete. Compare your files again before exporting.')
      return row
    })
  } else if (kind === 'changed') {
    headers = ['matching_key', 'column', 'old_value', 'new_value']
    rows = result.records.filter((record) => record.category === 'changed')
      .flatMap((record) => record.changes.map((change) => [record.key, change.column, change.oldValue, change.newValue]))
  } else {
    headers = ['category', 'record_count']
    rows = (['added', 'removed', 'changed', 'unchanged'] as const).map((category) => [category, String(result.counts[category])])
  }

  let neutralizedCells = 0
  function safeCell(value: string) {
    // CSV quoting alone does not prevent spreadsheet formula interpretation.
    // oxlint-disable-next-line no-control-regex -- leading control characters must be checked for spreadsheet safety.
    if (/^[\u0000-\u0020]*[=+\-@]/.test(value) || /^[\t\r\n]/.test(value)) {
      neutralizedCells++
      return `'${value}`
    }
    return value
  }
  let csv = Papa.unparse({ fields: headers.map(safeCell), data: rows.map((row) => row.map(safeCell)) }, {
    quotes: true,
    delimiter: ',',
    newline: '\r\n',
  })
  if (rows.length === 0) csv = csv.replace(/\r\n$/, '')
  return { csv, fileName: `csv-compare-${kind}.csv`, rowCount: rows.length, neutralizedCells }
}
