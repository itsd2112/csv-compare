import Papa from 'papaparse'
import type { ParsedCsv } from '../../types/csv'

export const MAX_FILE_BYTES = 2 * 1024 * 1024
export const MAX_ROWS = 50_000
export const MAX_COLUMNS = 100
export const MAX_CELLS = 250_000

export function parseCsv(text: string): ParsedCsv {
  const result = Papa.parse<string[]>(text.replace(/^\uFEFF/, ''), {
    delimiter: ',',
    header: false,
    dynamicTyping: false,
    skipEmptyLines: false,
  })

  if (result.errors.length) {
    const error = result.errors[0]
    const position = typeof error.row === 'number' ? ` near record ${error.row + 1}` : ''
    throw new Error(`Invalid CSV${position}: ${error.message}`)
  }

  // Keep original logical record numbers for useful validation messages.
  const records = result.data
    .map((cells, index) => ({ cells, record: index + 1 }))
    .filter(({ cells }) => !cells.every((cell) => cell === ''))

  if (!records.length) throw new Error('This file is empty. Add a header row and try again.')
  const headers = records[0].cells
  if (headers.length > MAX_COLUMNS) throw new Error('This CSV has too many columns. Use up to 100 columns per file.')
  if (records.length - 1 > MAX_ROWS) throw new Error('This CSV has too many records. Use up to 50,000 data records per file.')
  if (headers.length * (records.length - 1) > MAX_CELLS) throw new Error('This CSV contains too many cells. Split it into smaller files with up to 250,000 data cells each.')
  const seen = new Set<string>()
  for (const header of headers) {
    if (!header.trim()) throw new Error('Every column needs a header. Rename empty headers and try again.')
    if (seen.has(header)) throw new Error(`Duplicate header "${header}". Each column needs a unique name.`)
    seen.add(header)
  }

  const rows = records.slice(1).map(({ cells, record }) => {
    if (cells.length !== headers.length) {
      throw new Error(`Record ${record} has ${cells.length} fields; expected ${headers.length}. Check commas and quotes.`)
    }
    return cells
  })

  return { headers, rows }
}

export async function readCsvFile(file: File, onPhase?: (phase: string) => void): Promise<ParsedCsv> {
  onPhase?.('Validating file')
  if (!file.name.toLowerCase().endsWith('.csv')) {
    throw new Error('Choose a .csv file. Excel workbooks are not supported yet.')
  }
  if (file.size > MAX_FILE_BYTES) throw new Error('Choose a CSV up to 2 MB for this first version.')
  onPhase?.('Reading file')
  const bytes = await file.arrayBuffer()
  let text: string
  try {
    onPhase?.('Checking text encoding')
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new Error('Save this file as UTF-8 CSV and try again.')
  }
  if (text.includes('\0')) throw new Error('This file contains unsupported binary data. Export it as UTF-8 CSV.')
  onPhase?.('Parsing and validating CSV records')
  return parseCsv(text)
}
