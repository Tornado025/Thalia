import { Directory, File, Paths } from 'expo-file-system'
import { Platform } from 'react-native'

import { encodeWav } from './wav'

const isWeb = Platform.OS === 'web'

/** Where a recording's WAV lives. expo-file-system has no web backend, so the browser preview gets a placeholder. */
export function recordingWavPath(id: string): string {
  if (isWeb) return `web-preview://recordings/${id}.wav`
  return new File(Paths.document, 'recordings', `${id}.wav`).uri
}

/** Write 16 kHz mono PCM16 as `recordings/<id>.wav`; returns its URI. */
export async function saveRecordingWav(id: string, samples: Int16Array): Promise<string> {
  const uri = recordingWavPath(id)
  if (isWeb) return uri
  new Directory(Paths.document, 'recordings').create({ intermediates: true, idempotent: true })
  const file = new File(uri)
  file.create({ overwrite: true })
  await file.write(encodeWav(samples))
  return uri
}

/** A max-length (5 min) 16 kHz mono WAV is ~9.6 MB; keep double that free. */
const MIN_FREE_BYTES = 20 * 1024 * 1024

export function hasRoomToRecord(): boolean {
  if (isWeb) return true
  try {
    return Number(Paths.availableDiskSpace) >= MIN_FREE_BYTES // BigInt on iOS
  } catch {
    return true // Can't tell — don't block recording.
  }
}

/** Write a throwaway clip (e.g. a re-dictated field) to the cache dir; returns its URI. */
export async function saveTempWav(samples: Int16Array): Promise<string> {
  const file = new File(Paths.cache, `dictate-${Date.now()}.wav`)
  file.create({ overwrite: true })
  await file.write(encodeWav(samples))
  return file.uri
}

export function deleteFileQuietly(uri: string) {
  try {
    const f = new File(uri)
    if (f.exists) f.delete()
  } catch {
    // Cache file already gone.
  }
}

export function audioFileExists(uri: string): boolean {
  if (isWeb) return false
  try {
    return new File(uri).exists
  } catch {
    return false
  }
}
