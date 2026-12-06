import { Mic, Square } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, View } from 'react-native'

import { deleteFileQuietly, saveTempWav } from '../../audio/paths'
import { transcribeClip } from '../../state/transcribe'
import { useRecorder } from '../../state/useRecorder'
import { formatDuration } from '../format'
import { color, radius, touch } from '../theme'
import { Txt } from './Txt'

const MAX_MS = 60_000

/**
 * Mic button that re-dictates one field: tap to record, tap again to stop; the clip is
 * transcribed with the active model and handed to `onText`. The clip is not kept.
 */
export function DictateButton({ label, onText, compact }: { label: string; onText: (text: string) => void; compact?: boolean }) {
  const rec = useRecorder()
  const [progress, setProgress] = useState<number | null>(null)
  const recording = rec.state === 'recording'

  useEffect(() => {
    if (rec.state === 'denied') {
      Alert.alert('Microphone is off for Thalia', 'Allow microphone access in Settings to dictate.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ])
    } else if (rec.state === 'error') {
      Alert.alert('Could not start the microphone', rec.error ?? undefined)
    }
  }, [rec.state, rec.error])

  useEffect(() => {
    if (recording && rec.elapsedMs >= MAX_MS) stopAndTranscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.elapsedMs])

  // Release the mic if the screen closes mid-dictation.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => rec.discard(), [])

  async function stopAndTranscribe() {
    const audio = rec.stop()
    if (audio.durationMs < 500) return
    setProgress(0)
    let uri: string | null = null
    try {
      uri = await saveTempWav(audio.samples)
      const text = await transcribeClip(uri, setProgress)
      if (text.trim()) onText(text.trim())
      else Alert.alert('Did not catch that', 'Nothing was heard — try again a little closer to the phone.')
    } catch (e) {
      Alert.alert('Transcription failed', e instanceof Error ? e.message : String(e))
    } finally {
      if (uri) deleteFileQuietly(uri)
      setProgress(null)
    }
  }

  if (progress !== null) {
    return (
      <View style={[styles.btn, styles.busy, compact && styles.compact]} accessibilityLabel={`Transcribing ${label}`}>
        <ActivityIndicator color={color.ink} />
        {!compact && <Txt variant="caption" style={{ color: color.ink }}>{Math.round(progress)}%</Txt>}
      </View>
    )
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={recording ? `Stop dictating ${label}` : `Dictate ${label}`}
      onPress={recording ? stopAndTranscribe : rec.start}
      style={({ pressed }) => [styles.btn, recording ? styles.rec : styles.idle, compact && styles.compact, pressed && { opacity: 0.85 }]}>
      {recording ? <Square size={18} color={color.dText} fill={color.dText} /> : <Mic size={20} color={color.onAccent} />}
      {!compact && (
        <Txt variant="semibold" style={{ color: recording ? color.dText : color.onAccent }}>
          {recording ? formatDuration(rec.elapsedMs) : 'Speak'}
        </Txt>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  btn: {
    minHeight: touch.min, minWidth: 96, paddingHorizontal: 14, borderRadius: radius.pill,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  idle: { backgroundColor: color.accent },
  rec: { backgroundColor: color.recRed },
  busy: { backgroundColor: color.segmentBg },
  compact: { minWidth: touch.min, width: touch.min, paddingHorizontal: 0 },
})
