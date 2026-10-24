import type { ParsedCsv } from '../types/csv'
import type { ComparisonConfig, ComparisonResult } from '../lib/comparison/compareRows'

export type WorkerRequest =
  | { id: number; kind: 'parse'; file: File }
  | { id: number; kind: 'compare'; oldFile: ParsedCsv; newFile: ParsedCsv; config: ComparisonConfig }

export interface JobProgress { phase: string; percent?: number }
export type WorkerResponse<T = ParsedCsv | ComparisonResult> =
  | { id: number; kind: 'progress'; progress: JobProgress }
  | { id: number; kind: 'success'; data: T }
  | { id: number; kind: 'error'; message: string }
