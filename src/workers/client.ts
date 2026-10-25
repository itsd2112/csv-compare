import { startWorkerJob } from './job'
import type { JobProgress, WorkerRequest } from './protocol'

export function runCsvJob<T>(request: WorkerRequest, onProgress: (progress: JobProgress) => void) {
  const worker = new Worker(new URL('./csv.worker.ts', import.meta.url), { type: 'module' })
  return startWorkerJob<T>(worker, request, onProgress)
}
