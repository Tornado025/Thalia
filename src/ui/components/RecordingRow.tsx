import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { audioFileExists } from '../../audio/paths'
import { usePlayback } from '../../audio/player'
import type { Recording } from '../../db/recordings'
import { modelById } from '../../models/manifest'
import { uniqueTerms } from '../../nlp'
import { formatClock, formatDuration } from '../format'
import { color } from '../theme'
import { PlayButton } from './AudioRow'
import { Card } from './Card'
import { Chip, ChipRow } from './Chip'
import { Txt } from './Txt'
import { Waveform } from './Waveform'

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
              {modelLabel(rec.modelId) ? ` · ${modelLabel(rec.modelId)}` : ''}
            </Txt>
          </View>
          {rec.demoId && <Chip pill label="Demo" tone="neutral" />}
        </View>
        {!compact && rec.waveform.length > 0 && (
          <Waveform peaks={rec.waveform} height={28} progress={active && rec.durationMs ? (positionSec * 1000) / rec.durationMs : 0} />
        )}
        {!compact && rec.text ? (
          <Txt variant="body" numberOfLines={2} style={{ color: color.textSecondary, fontSize: 14 }}>{rec.text}</Txt>
        ) : null}
        <View style={styles.bottom}>
          <View style={{ flex: 1 }}>
            <ChipRow labels={uniqueTerms(rec.terms).map((t) => t.term).slice(0, compact ? 3 : 5)} />
          </View>
        </View>
      </Card>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 8 },
})
