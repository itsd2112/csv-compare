import { useId } from 'react'
import type { ParsedCsv } from '../types/csv'

export function CsvPreview({ data, fileName }: { data: ParsedCsv; fileName: string }) {
  const preview = data.rows.slice(0, 10)
  const headingId = useId()
  return (
    <section className="preview-panel" aria-labelledby={headingId}>
      <div className="preview-heading">
        <div><p className="eyebrow">FILE PREVIEW</p><h2 id={headingId}>{fileName}</h2></div>
        <span className="success-badge">Ready to review</span>
      </div>
      <div className="stats">
        <p><strong>{data.rows.length.toLocaleString()}</strong> records</p>
        <p><strong>{data.headers.length.toLocaleString()}</strong> columns</p>
        <p>Showing {preview.length} of {data.rows.length.toLocaleString()} records</p>
      </div>
      {preview.length === 0 ? <p className="empty-message">Headers found. This file has no data records.</p> : (
        <div className="table-scroll" role="region" aria-label="CSV preview table" tabIndex={0}>
          <table>
            <caption className="visually-hidden">First {preview.length} records from {fileName}</caption>
            <thead><tr><th scope="col">#</th>{data.headers.map((header) => <th scope="col" key={header}>{header}</th>)}</tr></thead>
            <tbody>{preview.map((row, index) => (
              <tr key={index}><th scope="row">{index + 1}</th>{row.map((cell, column) => <td key={column}>{cell || <span className="empty-cell">empty</span>}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  )
}
