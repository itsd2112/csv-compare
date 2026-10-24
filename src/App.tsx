import { useRef, useState } from 'react'
import { FileUpload } from './components/FileUpload'
import { CsvPreview } from './components/CsvPreview'
import { ComparisonPanel } from './components/ComparisonPanel'
import { readCsvFile } from './lib/csv/parseCsv'
import type { ParsedCsv } from './types/csv'
import './App.css'

type Side = 'old' | 'new'
type UploadState =
  | { status: 'idle' }
  | { status: 'loading'; fileName: string }
  | { status: 'error'; message: string }
  | { status: 'ready'; fileName: string; data: ParsedCsv }

function App() {
  const [files, setFiles] = useState<Record<Side, UploadState>>({ old: { status: 'idle' }, new: { status: 'idle' } })
  const requestIds = useRef<Record<Side, number>>({ old: 0, new: 0 })

  function update(side: Side, state: UploadState) {
    setFiles((current) => ({ ...current, [side]: state }))
  }

  async function loadFile(side: Side, file?: File) {
    const id = ++requestIds.current[side]
    const sampleName = side === 'old' ? 'orders.csv' : 'orders-new.csv'
    const fileName = file?.name ?? sampleName
    update(side, { status: 'loading', fileName })
    try {
      let selectedFile = file
      if (!selectedFile) {
        const response = await fetch(`${import.meta.env.BASE_URL}samples/${sampleName}`)
        if (!response.ok) throw new Error('Could not load the example. Choose a local CSV or try again.')
        selectedFile = new File([await response.blob()], sampleName)
      }
      const data = await readCsvFile(selectedFile)
      if (id === requestIds.current[side]) update(side, { status: 'ready', fileName, data })
    } catch (error) {
      if (id === requestIds.current[side]) update(side, { status: 'error', message: error instanceof Error ? error.message : 'Could not read this file. Please try again.' })
    }
  }

  function clear(side: Side) {
    requestIds.current[side]++
    update(side, { status: 'idle' })
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="./"><span className="brand-mark" aria-hidden="true">≋</span> CSV Compare</a>
        <span className="local-badge"><span aria-hidden="true">●</span> Files stay on your device</span>
      </header>
      <main>
        <div className="intro"><p className="eyebrow">A CLEARER VIEW OF YOUR DATA</p><h1>See exactly what changed.</h1><p>Compare two snapshots by a matching column.<br />Find added, removed, and updated records in one place.</p></div>
        <ol className="steps" aria-label="Comparison steps">
          <li aria-current={files.old.status !== 'ready' || files.new.status !== 'ready' ? 'step' : undefined}><span>1</span> Upload your files</li>
          <li aria-current={files.old.status === 'ready' && files.new.status === 'ready' ? 'step' : undefined}><span>2</span> Configure and compare</li>
        </ol>
        <div className="upload-grid">
          {(['old', 'new'] as const).map((side) => {
            const state = files[side]
            return <div key={side} className="file-slot">
              <FileUpload side={side} onSelect={(file) => void loadFile(side, file)} onSample={() => void loadFile(side)} />
              <div className="status" role="status" aria-live="polite">
                {state.status === 'loading' && <p>Reading {state.fileName}…</p>}
                {state.status === 'ready' && <p>{state.data.rows.length.toLocaleString()} records loaded.</p>}
              </div>
              {state.status === 'error' && <div className="error" role="alert"><strong>We couldn’t read the {side} CSV.</strong><p>{state.message}</p></div>}
              {state.status === 'ready' && <>
                <details className="preview-details"><summary>Preview {side} file: {state.fileName}</summary><CsvPreview data={state.data} fileName={state.fileName} /></details>
                <button className="clear-button" type="button" onClick={() => clear(side)}>Clear {side} file</button>
              </>}
            </div>
          })}
        </div>
        {files.old.status === 'ready' && files.new.status === 'ready' ? (
          <ComparisonPanel oldFile={files.old.data} newFile={files.new.data} />
        ) : <p className="configuration-hint">Load both files to choose your matching column and compare.</p>}
        <p className="privacy-note">Files are read in this browser. No account or file upload to a server is needed.</p>
      </main>
      <footer>CSV Compare <span>Local comparison · Up to 2 MB per file</span></footer>
    </div>
  )
}
export default App
