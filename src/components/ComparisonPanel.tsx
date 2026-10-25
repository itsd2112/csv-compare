import { useEffect, useRef, useState } from 'react'
import type { ParsedCsv } from '../types/csv'
import { runCsvJob } from '../workers/client'
import type { WorkerJob } from '../workers/job'
import type { JobProgress } from '../workers/protocol'
import { ProcessingStatus } from './ProcessingStatus'
import { ResultDownloads } from './ResultDownloads'
import type { Category, ComparisonResult } from '../lib/comparison/compareRows'

const categories: Category[] = ['added', 'removed', 'changed', 'unchanged']
const PAGE_SIZE = 10

export function ComparisonPanel({ oldFile, newFile }: { oldFile: ParsedCsv; newFile: ParsedCsv }) {
  const shared = oldFile.headers.filter((header) => newFile.headers.includes(header))
  const oldOnly = oldFile.headers.filter((header) => !newFile.headers.includes(header))
  const newOnly = newFile.headers.filter((header) => !oldFile.headers.includes(header))
  const [keyColumn, setKeyColumn] = useState('')
  const [columns, setColumns] = useState<string[]>([])
  const [trimValues, setTrimValues] = useState(false)
  const [result, setResult] = useState<ComparisonResult | null>(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Category | 'all'>('all')
  const [page, setPage] = useState(0)
  const [progress, setProgress] = useState<JobProgress | null>(null)
  const [cancelled, setCancelled] = useState(false)
  const requestId = useRef(0)
  const jobRef = useRef<WorkerJob<ComparisonResult> | null>(null)

  useEffect(() => () => { requestId.current++; jobRef.current?.cancel() }, [])

  function invalidate() {
    requestId.current++
    jobRef.current?.cancel(); jobRef.current = null
    setProgress(null); setCancelled(false)
    setResult(null); setError(''); setPage(0); setFilter('all')
  }
  async function compare() {
    invalidate()
    const id = requestId.current
    setProgress({ phase: 'Starting background comparison' })
    try {
      const job = runCsvJob<ComparisonResult>({ id, kind: 'compare', oldFile, newFile, config: { keyColumn, comparedColumns: columns, trimValues } }, (nextProgress) => {
        if (id === requestId.current) setProgress(nextProgress)
      })
      jobRef.current = job
      const data = await job.promise
      if (id === requestId.current) setResult(data)
    } catch (failure) {
      if (id === requestId.current) setError(failure instanceof Error ? failure.message : 'Could not compare these files.')
    } finally {
      if (id === requestId.current) { setProgress(null); jobRef.current = null }
    }
  }

  const records = result?.records.filter((record) => filter === 'all' || record.category === filter) ?? []
  const pageCount = Math.max(1, Math.ceil(records.length / PAGE_SIZE))
  const visible = records.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  return (
    <section className="comparison-section" aria-labelledby="comparison-title">
      <p className="eyebrow">MAKE THE CONNECTION</p><h2 id="comparison-title">Choose how to compare</h2>
      <p className="section-description">Use a unique ID to match records, even when rows appear in a different order.</p>
      {oldOnly.length > 0 && <p className="schema-note">Only in old file: {oldOnly.join(', ')}. These columns are excluded.</p>}
      {newOnly.length > 0 && <p className="schema-note">Only in new file: {newOnly.join(', ')}. These columns are excluded.</p>}
      {shared.length < 2 ? <p className="error" role="alert">Both files need a shared matching column and at least one other shared column to compare. Header names must match exactly.</p> : <>
        <label className="key-label" htmlFor="matching-column">Matching column</label>
        <select id="matching-column" value={keyColumn} onChange={(event) => {
          const key = event.target.value
          invalidate(); setKeyColumn(key); setColumns(key ? shared.filter((column) => column !== key) : [])
        }}>
          <option value="">Select a unique ID column</option>
          {shared.map((column) => <option key={column} value={column}>{column}</option>)}
        </select>
        <p className="field-help">Every data row must have a non-empty, unique value in this column.</p>
        {keyColumn && <fieldset className="column-options"><legend>Columns to compare</legend>
          {shared.filter((column) => column !== keyColumn).map((column) => <label key={column}>
            <input type="checkbox" checked={columns.includes(column)} onChange={(event) => {
              invalidate(); setColumns((current) => event.target.checked ? [...current, column] : current.filter((name) => name !== column))
            }} />{column}
          </label>)}
        </fieldset>}
        <label className="trim-option"><input type="checkbox" checked={trimValues} onChange={(event) => { invalidate(); setTrimValues(event.target.checked) }} />Ignore leading and trailing spaces in keys and values</label>
        <p className="field-help">Case-sensitive text comparison. For example, 500 and 500.00 are different.</p>
        <button className="compare-button" type="button" disabled={!keyColumn || !columns.length || progress !== null} onClick={() => void compare()}>Compare files →</button>
        {keyColumn && !columns.length && <p className="field-help">Select at least one column to compare.</p>}
      </>}
      {progress && <ProcessingStatus label="Comparing files" progress={progress} onCancel={() => { invalidate(); setCancelled(true) }} />}
      {cancelled && <p role="status" className="field-help">Comparison cancelled. Your files and settings are ready to try again.</p>}
      {error && <p className="error comparison-error" role="alert">{error}</p>}
      {result && <section className="comparison-results" aria-labelledby="results-title">
        <h2 id="results-title">Your comparison</h2>
        <p role="status">Comparison complete. {result.counts.added} added, {result.counts.removed} removed, {result.counts.changed} changed, and {result.counts.unchanged} unchanged.</p>
        <div className="result-counts">{categories.map((category) => <div key={category}><strong>{result.counts[category].toLocaleString()}</strong><span>{category}</span></div>)}</div>
        <ResultDownloads result={result} oldFile={oldFile} newFile={newFile} />
        <label className="key-label" htmlFor="result-filter">Show records</label>
        <select id="result-filter" value={filter} onChange={(event) => { setFilter(event.target.value as Category | 'all'); setPage(0) }}>
          <option value="all">All records ({result.records.length})</option>
          {categories.map((category) => <option key={category} value={category}>{category} ({result.counts[category]})</option>)}
        </select>
        <div className="table-scroll results-table" role="region" aria-label="Comparison results table" tabIndex={0}>
          <table><caption className="visually-hidden">Comparison by {keyColumn}</caption>
            <thead><tr><th scope="col">{keyColumn}</th><th scope="col">Result</th><th scope="col">Details</th></tr></thead>
            <tbody>{visible.map((record) => <tr key={record.key}>
              <th scope="row">{record.key}</th><td><span className={`category ${record.category}`}>{record.category}</span></td>
              <td>{record.category === 'changed' ? <ul className="change-list">{record.changes.map((change) => <li key={change.column}><strong>{change.column}</strong>: <span className="cell-value">{JSON.stringify(change.oldValue)}</span> → <span className="cell-value">{JSON.stringify(change.newValue)}</span></li>)}</ul>
                : record.category === 'unchanged' ? 'Selected columns match.' : <dl className="record-values">{(record.category === 'added' ? newFile.headers : oldFile.headers).map((header, index) => <div key={header}><dt>{header}</dt><dd>{JSON.stringify((record.newRow ?? record.oldRow)![index])}</dd></div>)}</dl>}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {!records.length && <p className="empty-message">No records in this category.</p>}
        <div className="pagination"><button type="button" disabled={page === 0} onClick={() => setPage((current) => current - 1)}>Previous</button><span>Page {page + 1} of {pageCount} · {records.length} records</span><button type="button" disabled={page + 1 >= pageCount} onClick={() => setPage((current) => current + 1)}>Next</button></div>
      </section>}
    </section>
  )
}
