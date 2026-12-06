import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { audioFileExists } from '../../audio/paths'
import { usePlayback } from '../../audio/player'
import type { Recording } from '../../db/recordings'
import { modelById } from '../../models/manifest'
import { formatClock, formatDuration, formatSeconds, formatSpeed } from '../format'
import { color } from '../theme'
import { PlayButton } from './AudioRow'
import { Card } from './Card'
import { Chip } from './Chip'
import { Txt } from './Txt'

export function recordingLabel(r: Recording) {
  return r.title ?? (r.demoId ? 'Demo clip' : 'Recording')
}

/** Short name of the model that made the current transcript ("mock:small" → "Thalia Small · mock"). */
export function modelLabel(modelId: string | null): string | null {
  if (!modelId) return null
  const mock = modelId.startsWith('mock:')
  const m = modelById(mock ? modelId.slice(5) : modelId)
  return `${m?.name ?? modelId}${mock ? ' · mock' : ''}`
}

/** History / Home row. Tap opens the transcript. */
export function RecordingRow({ rec, onLongPress, compact }: { rec: Recording; onLongPress?: () => void; compact?: boolean }) {
  const { id: activeId, playing, positionSec, toggle } = usePlayback()
  const active = activeId === rec.id
  const hasAudio = !compact && audioFileExists(rec.wavPath)
  const speed = formatSpeed(rec.durationMs, rec.transcribeMs)
  const stats = [
    modelLabel(rec.modelId),
    rec.transcribeMs ? formatSeconds(rec.transcribeMs) : null,
    speed ? `${speed} real time` : null,
  ].filter((x): x is string => !!x)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={recordingLabel(rec)}
      onPress={() => router.push(`/transcript/${rec.id}`)}
      onLongPress={onLongPress}>
      <Card style={styles.card}>
        <View style={styles.top}>
          {hasAudio && <PlayButton playing={active && playing} onPress={() => toggle(rec.id, rec.wavPath)} />}
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="semibold" numberOfLines={1}>{recordingLabel(rec)}</Txt>
            <Txt variant="caption" numberOfLines={1}>
              {formatClock(rec.createdAt)} · {active ? `${formatDuration(positionSec * 1000)} / ` : ''}{formatDuration(rec.durationMs)}
            </Txt>
          </View>
          {rec.demoId && <Chip label="Demo" tone="neutral" />}
        </View>
        {!compact && rec.text ? (
          <Txt variant="body" numberOfLines={2} style={{ color: color.textSecondary, fontSize: 15 }}>{rec.text}</Txt>
        ) : null}
        {stats.length > 0 && <Txt variant="caption" numberOfLines={1}>{stats.join(' · ')}</Txt>}
      </Card>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
})
