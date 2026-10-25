import type { JobProgress, WorkerRequest, WorkerResponse } from './protocol'

export interface WorkerPort {
  onmessage: ((event: MessageEvent) => void) | null
  onerror: ((event: ErrorEvent) => void) | null
  onmessageerror: ((event: MessageEvent) => void) | null
  postMessage(message: WorkerRequest): void
  terminate(): void
}
export interface WorkerJob<T> { promise: Promise<T>; cancel: () => void }

// Each job owns one worker. Termination interrupts CPU work as well as file reads.
export function startWorkerJob<T>(worker: WorkerPort, request: WorkerRequest, onProgress: (progress: JobProgress) => void): WorkerJob<T> {
  let cancel = () => {}
  const promise = new Promise<T>((resolve, reject) => {
    let settled = false
    function finish(error?: Error, data?: T) {
      if (settled) return
      settled = true
      worker.onmessage = null; worker.onerror = null; worker.onmessageerror = null
      worker.terminate()
      if (error) reject(error)
      else resolve(data as T)
    }
    cancel = () => finish(new DOMException('Processing cancelled.', 'AbortError'))
    worker.onmessage = (event: MessageEvent<WorkerResponse<T>>) => {
      if (settled || event.data.id !== request.id) return
      const response = event.data
      if (response.kind === 'progress') onProgress(response.progress)
      else if (response.kind === 'error') finish(new Error(response.message))
      else finish(undefined, response.data)
    }
    worker.onerror = (event) => { event.preventDefault(); finish(new Error('Background processing failed. Please try again.')) }
    worker.onmessageerror = () => finish(new Error('Could not read the background result. Please try again.'))
    try { worker.postMessage(request) }
    catch { finish(new Error('Could not start background processing. Please try again.')) }
  })
  return { promise, cancel: () => cancel() }
}
