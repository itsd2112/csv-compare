import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startWorkerJob } from '../src/workers/job.ts'
import type { WorkerPort } from '../src/workers/job.ts'
import type { WorkerRequest } from '../src/workers/protocol.ts'

class FakeWorker implements WorkerPort {
  onmessage: WorkerPort['onmessage'] = null
  onerror: WorkerPort['onerror'] = null
  onmessageerror: WorkerPort['onmessageerror'] = null
  terminations = 0
  posted: WorkerRequest | undefined
  postMessage(message: WorkerRequest) { this.posted = message }
  terminate() { this.terminations++ }
  reply(data: unknown) { this.onmessage?.({ data } as MessageEvent) }
}
const request: WorkerRequest = { id: 42, kind: 'parse', file: new File(['id\n1'], 'test.csv') }

test('forwards progress and matching results, ignores stale messages, then disposes', async () => {
  const worker = new FakeWorker()
  const phases: string[] = []
  const job = startWorkerJob<string>(worker, request, (progress) => phases.push(progress.phase))
  assert.equal(worker.posted, request)
  worker.reply({ id: 41, kind: 'success', data: 'stale' })
  worker.reply({ id: 41, kind: 'progress', progress: { phase: 'stale' } })
  worker.reply({ id: 42, kind: 'progress', progress: { phase: 'Reading file' } })
  worker.reply({ id: 42, kind: 'success', data: 'current' })
  assert.equal(await job.promise, 'current')
  assert.deepEqual(phases, ['Reading file'])
  assert.equal(worker.terminations, 1)
  assert.equal(worker.onmessage, null)
  job.cancel()
  assert.equal(worker.terminations, 1)
})
test('cancellation rejects once, terminates actual work, and ignores late callbacks', async () => {
  const worker = new FakeWorker()
  let callbacks = 0
  const job = startWorkerJob(worker, request, () => callbacks++)
  const lateHandler = worker.onmessage!
  const rejected = assert.rejects(job.promise, { name: 'AbortError' })
  job.cancel(); job.cancel()
  lateHandler({ data: { id: 42, kind: 'progress', progress: { phase: 'Late' } } } as MessageEvent)
  lateHandler({ data: { id: 42, kind: 'success', data: 'late' } } as MessageEvent)
  await rejected
  assert.equal(callbacks, 0)
  assert.equal(worker.terminations, 1)
})
test('worker validation errors and runtime failures reject and release resources', async () => {
  const worker = new FakeWorker()
  const job = startWorkerJob(worker, request, () => {})
  const rejected = assert.rejects(job.promise, /Bad input/)
  worker.reply({ id: 42, kind: 'error', message: 'Bad input' })
  await rejected
  assert.equal(worker.terminations, 1)
  const failed = new FakeWorker()
  const crash = startWorkerJob(failed, request, () => {})
  const crashed = assert.rejects(crash.promise, /Background processing failed/)
  failed.onerror!({ preventDefault() {} } as ErrorEvent)
  await crashed
  assert.equal(failed.terminations, 1)
})
test('uncloneable requests and unreadable replies fail cleanly', async () => {
  const worker = new FakeWorker()
  worker.postMessage = () => { throw new Error('clone failure') }
  await assert.rejects(startWorkerJob(worker, request, () => {}).promise, /Could not start/)
  assert.equal(worker.terminations, 1)
  const unreadable = new FakeWorker()
  const job = startWorkerJob(unreadable, request, () => {})
  const rejected = assert.rejects(job.promise, /Could not read/)
  unreadable.onmessageerror!({} as MessageEvent)
  await rejected
  assert.equal(unreadable.terminations, 1)
})
