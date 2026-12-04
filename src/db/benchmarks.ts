import type { BenchmarkRow } from '../bench/csv'
import { getDb, newId } from './client'

type Row = {
  id: string; created_at: number; device: string; model_id: string; clip: string
  audio_ms: number; load_ms: number; transcribe_ms: number; rtf: number; text: string
}

export async function insertBenchmark(r: Omit<BenchmarkRow, 'id' | 'createdAt'>): Promise<void> {
  const db = await getDb()
  await db.runAsync(
    `INSERT INTO benchmarks (id, created_at, device, model_id, clip, audio_ms, load_ms, transcribe_ms, rtf, text)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    newId(), Date.now(), r.device, r.modelId, r.clip, r.audioMs, r.loadMs, r.transcribeMs, r.rtf, r.text,
  )
}

export async function listBenchmarks(): Promise<BenchmarkRow[]> {
  const db = await getDb()
  const rows = await db.getAllAsync<Row>('SELECT * FROM benchmarks ORDER BY created_at')
  return rows.map((r) => ({
    id: r.id, createdAt: r.created_at, device: r.device, modelId: r.model_id, clip: r.clip,
    audioMs: r.audio_ms, loadMs: r.load_ms, transcribeMs: r.transcribe_ms, rtf: r.rtf, text: r.text,
  }))
}

export async function clearBenchmarks(): Promise<void> {
  const db = await getDb()
  await db.runAsync('DELETE FROM benchmarks')
}
