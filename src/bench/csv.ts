export type BenchmarkRow = {
  id: string
  createdAt: number
  device: string
  modelId: string
  clip: string
  audioMs: number
  loadMs: number
  transcribeMs: number
  rtf: number
  text: string
}

/** Real-time factor: transcription time over audio length (< 1 = faster than real time). */
export const realTimeFactor = (transcribeMs: number, audioMs: number) => (audioMs > 0 ? transcribeMs / audioMs : 0)

const cell = (v: string | number) => {
  const s = String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const HEADER = ['created_at', 'device', 'model_id', 'clip', 'audio_ms', 'load_ms', 'transcribe_ms', 'rtf', 'text']

/** RFC 4180 CSV with a UTF-8 BOM so Excel shows Kannada correctly. */
export function benchmarksCsv(rows: BenchmarkRow[]): string {
  const lines = rows.map((r) =>
    [new Date(r.createdAt).toISOString(), r.device, r.modelId, r.clip, r.audioMs, r.loadMs, r.transcribeMs, r.rtf.toFixed(3), r.text]
      .map(cell)
      .join(','),
  )
  return '﻿' + [HEADER.join(','), ...lines].join('\r\n') + '\r\n'
}
