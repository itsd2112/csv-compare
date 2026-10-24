import { useEffect, useRef, useState } from 'react'
import type { ParsedCsv } from '../types/csv'
import type { ComparisonResult } from '../lib/comparison/compareRows'
import type { DownloadArtifact, ExportKind } from '../lib/export/buildCsvExport'
import { runCsvJob } from '../workers/client'
import type { WorkerJob } from '../workers/job'
import type { JobProgress } from '../workers/protocol'
import { ProcessingStatus } from './ProcessingStatus'

const exports: { kind: ExportKind; label: string }[] = [
  { kind: 'added', label: 'Added records' },
  { kind: 'removed', label: 'Removed records' },
  { kind: 'changed', label: 'Changed fields' },
  { kind: 'summary', label: 'Summary' },
]

export function ResultDownloads({ result, oldFile, newFile }: { result: ComparisonResult; oldFile: ParsedCsv; newFile: ParsedCsv }) {
  const [progress, setProgress] = useState<JobProgress | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const requestId = useRef(0)
  const job = useRef<WorkerJob<DownloadArtifact> | null>(null)
  const urls = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  useEffect(() => () => {
    requestId.current++
    job.current?.cancel()
    for (const [url, timer] of urls.current) { clearTimeout(timer); URL.revokeObjectURL(url) }
    urls.current.clear()
  }, [])

  function cancel() {
    requestId.current++
    job.current?.cancel(); job.current = null
    setProgress(null); setError(''); setMessage('Export cancelled. Your comparison results are still available.')
  }

  async function download(kind: ExportKind) {
    const id = ++requestId.current
    job.current?.cancel()
    setMessage(''); setError(''); setProgress({ phase: 'Starting CSV export' })
    try {
      const nextJob = runCsvJob<DownloadArtifact>({ id, kind: 'export', input: { kind, result, oldFile, newFile } }, (next) => {
        if (id === requestId.current) setProgress(next)
      })
      job.current = nextJob
      const artifact = await nextJob.promise
      if (id !== requestId.current) return
      const url = URL.createObjectURL(artifact.blob)
      const timer = setTimeout(() => { URL.revokeObjectURL(url); urls.current.delete(url) }, 30_000)
      urls.current.set(url, timer)
      const link = document.createElement('a')
      link.href = url; link.download = artifact.fileName
      document.body.append(link)
      try { link.click() } finally { link.remove() }
      setMessage(`${artifact.fileName} prepared with ${artifact.rowCount.toLocaleString()} data ${artifact.rowCount === 1 ? 'row' : 'rows'}. Your browser handles the download.${artifact.neutralizedCells ? ` ${artifact.neutralizedCells} cells received a safety prefix.` : ''}`)
    } catch (failure) {
      if (id === requestId.current) setError(failure instanceof Error ? failure.message : 'Could not export this report. Please try again.')
    } finally {
      if (id === requestId.current) { job.current = null; setProgress(null) }
    }
  }

  return <section className="download-section" aria-labelledby="download-title">
    <h3 id="download-title">Download CSV reports</h3>
    <p>Exports include all results in that category, across every page. Changed fields contains one row per field difference.</p>
    <div className="download-buttons">{exports.map(({ kind, label }) => <button type="button" key={kind} disabled={progress !== null} onClick={() => void download(kind)}>{label} ↓</button>)}</div>
    <p className="export-note">UTF-8 CSV. Formula-like cells receive a leading apostrophe for spreadsheet safety; this changes their exported text. Spreadsheet software may also reformat IDs or dates. Import columns as text to preserve them.</p>
    {progress && <ProcessingStatus label="Exporting report" progress={progress} onCancel={cancel} />}
    <p role="status" className="export-message">{message}</p>
    {error && <p role="alert" className="error">{error}</p>}
  </section>
}
