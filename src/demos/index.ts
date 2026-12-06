import { Directory, File, Paths } from 'expo-file-system'

import { newId } from '../db/client'
import { getDemoRecording, insertRecording, updateRecording } from '../db/recordings'
import type { NoiseLevel } from '../audio/noise'
import { authHeaders } from '../models/hf'
import { downloadFraction } from '../models/progress'
import demosJson from '../../assets/demos.json'

/**
 * Demo clips: short clips from the research test set (speakers never seen in training), with
 * their human reference transcripts. The audio is YouTube-derived, so it is NOT in this repo:
 * it lives in the private Hugging Face repo and is downloaded with the app token. Only the
 * transcripts, channel names and video ids (releasable) are in assets/demos.json.
 */
export type Demo = {
  id: string
  title: string
  channel: string
  videoId: string
  vehicle: string
  file: string
  url: string
  sha256: string
  sizeBytes: number
  durationMs: number
  noise: NoiseLevel
  reference: string
  waveform: number[]
}

export const demos = demosJson as Demo[]

const demoFile = (d: Demo) => new File(Paths.document, 'demos', d.file)

async function download(d: Demo, onProgress?: (p: number) => void): Promise<File> {
  const dest = demoFile(d)
  if (dest.exists && Number(dest.size) === d.sizeBytes) return dest
  new Directory(Paths.document, 'demos').create({ intermediates: true, idempotent: true })
  if (dest.exists) dest.delete()
  const task = File.createDownloadTask(d.url, dest, {
    headers: authHeaders(d.url),
    onProgress: ({ bytesWritten, totalBytes }) => onProgress?.(downloadFraction(bytesWritten, totalBytes, d.sizeBytes)),
  })
  const file = await task.downloadAsync()
  if (!file) throw new Error('Download cancelled')
  if ((await file.digest('SHA-256')) !== d.sha256) {
    file.delete()
    throw new Error('Download was corrupted — try again')
  }
  return file
}

/**
 * The History recording for a demo clip: the existing one, or download the audio and add it
 * (untranscribed). Returns the recording id.
 */
export async function addDemo(d: Demo, onProgress?: (p: number) => void): Promise<string> {
  const existing = await getDemoRecording(d.id)
  if (existing && new File(existing.wavPath).exists) return existing.id
  const file = await download(d, onProgress)
  if (existing) {
    await updateRecording(existing.id, { wavPath: file.uri })
    return existing.id
  }
  const id = newId()
  await insertRecording({
    id, title: d.title, wavPath: file.uri, durationMs: d.durationMs, noiseLevel: d.noise,
    waveform: d.waveform, reference: d.reference, demoId: d.id,
  })
  return id
}
