import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'

import { listCorrectedRecordings } from '../db/recordings'
import { manifestLines, toJsonl, wavEntryName } from './trainingManifest'
import { zip, type ZipEntry } from './zip'

/**
 * Zip every corrected clip (WAV + manifest.jsonl) into the cache dir and open the share sheet.
 * Returns the number of clips exported; clips whose WAV is missing are skipped.
 */
export async function exportTrainingQueue(): Promise<number> {
  const recs = await listCorrectedRecordings()
  const entries: ZipEntry[] = []
  const kept = []
  for (const line of manifestLines(recs)) {
    const rec = recs.find((r) => r.id === line.clip_id)!
    const wav = new File(rec.wavPath)
    if (!wav.exists) continue
    entries.push({ name: wavEntryName(rec.id), data: await wav.bytes() })
    kept.push(line)
  }
  if (!kept.length) return 0
  entries.unshift({ name: 'manifest.jsonl', data: new TextEncoder().encode(toJsonl(kept)) })

  const stamp = new Date().toISOString().slice(0, 10)
  const out = new File(Paths.cache, `thalia-training-${stamp}.zip`)
  out.create({ overwrite: true })
  await out.write(zip(entries))
  await Sharing.shareAsync(out.uri, { mimeType: 'application/zip', dialogTitle: 'Export training clips' })
  return kept.length
}
