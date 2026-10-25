import { readCsvFile } from '../lib/csv/parseCsv'
import { compareRows } from '../lib/comparison/compareRows'
import { buildCsvExport } from '../lib/export/buildCsvExport'
import type { JobProgress, WorkerRequest, WorkerResponse } from './protocol'

// A small structural interface avoids mixing DOM and WebWorker global libraries.
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null
  postMessage: (message: WorkerResponse) => void
}
scope.onmessage = async ({ data: request }) => {
  const progress = (value: JobProgress) => scope.postMessage({ id: request.id, kind: 'progress', progress: value })
  try {
    if (request.kind === 'export') {
      progress({ phase: 'Preparing spreadsheet-safe CSV' })
      const { csv, ...metadata } = buildCsvExport(request.input)
      const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' })
      scope.postMessage({ id: request.id, kind: 'success', data: { ...metadata, blob } })
      return
    }
    const data = request.kind === 'parse'
      ? await readCsvFile(request.file, (phase) => progress({ phase }))
      : compareRows(request.oldFile, request.newFile, request.config, progress)
    scope.postMessage({ id: request.id, kind: 'success', data })
  } catch (error) {
    scope.postMessage({ id: request.id, kind: 'error', message: error instanceof Error ? error.message : 'Could not process this file.' })
  }
}
