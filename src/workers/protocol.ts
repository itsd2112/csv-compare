import type { ParsedCsv } from '../types/csv'
import type { ComparisonConfig, ComparisonResult } from '../lib/comparison/compareRows'
import type { DownloadArtifact, ExportInput } from '../lib/export/buildCsvExport'

export type WorkerRequest =
  | { id: number; kind: 'parse'; file: File }
  | { id: number; kind: 'compare'; oldFile: ParsedCsv; newFile: ParsedCsv; config: ComparisonConfig }
  | { id: number; kind: 'export'; input: ExportInput }

export interface JobProgress { phase: string; percent?: number }
export type WorkerResponse<T = ParsedCsv | ComparisonResult | DownloadArtifact> =
  | { id: number; kind: 'progress'; progress: JobProgress }
  | { id: number; kind: 'success'; data: T }
  | { id: number; kind: 'error'; message: string }
