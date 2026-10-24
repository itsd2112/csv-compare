interface FileUploadProps {
  side: 'old' | 'new'
  onSelect: (file: File) => void
  onSample: () => void
}

export function FileUpload({ side, onSelect, onSample }: FileUploadProps) {
  return (
    <section className="upload-panel" aria-labelledby={`${side}-upload-title`}>
      <div className="upload-symbol" aria-hidden="true">↑</div>
      <h2 id={`${side}-upload-title`}>{side === 'old' ? 'Old file' : 'New file'}</h2>
      <p>{side === 'old' ? 'Your original data or earlier snapshot.' : 'Your updated data or latest snapshot.'}</p>
      <label className="file-label">
        <span>Choose CSV file</span>
        <input type="file" accept=".csv,text/csv" aria-label={`Choose ${side} CSV file`} aria-describedby={`${side}-file-help`}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file) onSelect(file)
          }} />
      </label>
      <p id={`${side}-file-help`} className="small">UTF-8 CSV · Up to 2 MB per file<br />50,000 records · 100 columns · <a href="/help.html#limits">Full limits</a></p>
      <button className="sample-button" type="button" onClick={onSample}>Try an example instead →</button>
    </section>
  )
}
