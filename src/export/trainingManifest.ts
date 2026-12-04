import type { Recording } from '../db/recordings'

/** One manifest.jsonl line — same schema as the research dataset (ARCHITECTURE §8). */
export type ManifestLine = {
  clip_id: string
  path: string
  duration: number
  channel: 'thalia-app'
  noise_level: string | null
  text: string
}

export const wavEntryName = (id: string) => `wavs/${id}.wav`

/** Corrected recordings with a transcript → manifest lines (duration in seconds). */
export function manifestLines(recs: Recording[]): ManifestLine[] {
  return recs
    .filter((r) => r.userCorrected && r.text?.trim())
    .map((r) => ({
      clip_id: r.id,
      path: wavEntryName(r.id),
      duration: Math.round(r.durationMs) / 1000,
      channel: 'thalia-app',
      noise_level: r.noiseLevel,
      text: r.text!.trim(),
    }))
}

export const toJsonl = (lines: ManifestLine[]) => lines.map((l) => JSON.stringify(l)).join('\n') + (lines.length ? '\n' : '')
