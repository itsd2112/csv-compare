import type { JobProgress } from '../workers/protocol'

export function ProcessingStatus({ progress, onCancel, label }: { progress: JobProgress; onCancel: () => void; label: string }) {
  return <div className="processing-panel">
    <div role="status" aria-live="polite"><strong>{label}</strong><p>{progress.phase}{progress.percent !== undefined ? ` · ${progress.percent}%` : ''}</p></div>
    <progress aria-label={label} max={100} value={progress.percent} />
    <button type="button" className="clear-button" onClick={onCancel}>Cancel {label.toLowerCase()}</button>
  </div>
}
