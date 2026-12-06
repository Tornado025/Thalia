import { router, useLocalSearchParams } from 'expo-router'
import { ChevronDown, Play } from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { engineKind } from '@/asr'
import { wordDiff } from '@/bench/diff'
import { runModel, type ModelRun } from '@/bench/runner'
import { findTerms, lexicon, normalizeWords } from '@/nlp'
import { listRecordings, type Recording } from '@/db/recordings'
import { models } from '@/models/manifest'
import { useModels } from '@/models/store'
import { AudioRow, Button, Card, Header, TermText, Txt } from '@/ui/components'
import { recordingLabel } from '@/ui/components/RecordingRow'
import { formatDuration, formatSeconds } from '@/ui/format'
import { color, font, radius, size, space, touch } from '@/ui/theme'

type Status =
  | { state: 'waiting' }
  | { state: 'running'; pct: number }
  | { state: 'done'; run: ModelRun; saved?: boolean }
  | { state: 'error'; message: string }

/** The clip's existing transcript as a finished run for the model that made it (raw model output). */
function savedRun(r: Recording): Record<string, Status> {
  if (!r.modelId || !r.rawText || r.transcribeMs === null) return {}
  const modelId = r.modelId.replace(/^mock:/, '')
  const norm = normalizeWords([{ text: r.rawText }], lexicon)
  const run: ModelRun = {
    modelId, loadMs: r.loadMs ?? 0, transcribeMs: r.transcribeMs, rawText: r.rawText,
    text: norm.text, words: norm.words, terms: findTerms(norm.words, lexicon),
  }
  return { [modelId]: { state: 'done', run, saved: true } }
}

/** Run one clip through every installed model, one at a time, releasing between runs. */
export default function CompareScreen() {
  const params = useLocalSearchParams<{ clip?: string }>()
  const { installed } = useModels()
  const [clips, setClips] = useState<Recording[]>([])
  const [clip, setClip] = useState<Recording | null>(null)
  const [picking, setPicking] = useState(false)
  const [status, setStatus] = useState<Record<string, Status>>({})
  const [running, setRunning] = useState(false)
  const cancelled = useRef(false)

  useEffect(() => {
    listRecordings('', 30).then((rs) => {
      const withText = rs.filter((r) => r.text?.trim())
      const first = withText.find((r) => r.id === params.clip) ?? withText[0] ?? null
      setClips(withText)
      setClip(first)
      setStatus(first ? savedRun(first) : {})
    })
    return () => {
      cancelled.current = true
    }
  }, [params.clip])

  // The mock engine needs no files, so every model counts as available there.
  const isReady = (id: string) => engineKind === 'mock' || !!installed[id]
  const ready = models.filter((m) => isReady(m.id))
  // Demo clips carry a human reference; otherwise the user's corrected transcript is the reference,
  // and without corrections there is nothing to score against.
  const reference = clip?.reference ?? (clip?.userCorrected ? clip.text ?? null : null)

  async function runAll() {
    if (!clip || running) return
    cancelled.current = false
    setRunning(true)
    setStatus(Object.fromEntries(ready.map((m) => [m.id, { state: 'waiting' } as Status])))
    for (const m of ready) {
      if (cancelled.current) break
      setStatus((s) => ({ ...s, [m.id]: { state: 'running', pct: 0 } }))
      try {
        const run = await runModel(m, clip.wavPath, (pct) => setStatus((s) => ({ ...s, [m.id]: { state: 'running', pct } })))
        setStatus((s) => ({ ...s, [m.id]: { state: 'done', run } }))
      } catch (e) {
        setStatus((s) => ({ ...s, [m.id]: { state: 'error', message: e instanceof Error ? e.message : String(e) } }))
      }
    }
    setRunning(false)
  }

  function pick(r: Recording) {
    setClip(r)
    setPicking(false)
    setStatus(savedRun(r))
  }

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
      <Header title="Compare models" />
      <ScrollView contentContainerStyle={styles.page}>
        {!clip ? (
          <Card style={{ gap: 10 }}>
            <Txt variant="semibold">No transcribed clips yet</Txt>
            <Button label="Record" onPress={() => router.replace('/recording')} />
          </Card>
        ) : (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change clip"
              disabled={running}
              onPress={() => setPicking((p) => !p)}
              style={styles.clipHead}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="semibold" numberOfLines={1}>{recordingLabel(clip)} · {formatDuration(clip.durationMs)}</Txt>
                <Txt variant="caption">
                  {clip.noiseLevel ? `Noise: ${clip.noiseLevel} · ` : ''}
                  {reference ? (clip.reference ? 'Scored against reference' : 'Scored against your fixes') : 'No reference, not scored'}
                </Txt>
              </View>
              {!running && <ChevronDown size={22} color={color.muted} />}
            </Pressable>

            {picking && (
              <Card style={{ paddingVertical: 4 }}>
                {clips.map((r) => (
                  <Pressable key={r.id} accessibilityRole="button" onPress={() => pick(r)} style={styles.pickRow}>
                    <Txt variant={r.id === clip.id ? 'semibold' : 'body'} numberOfLines={1} style={{ flex: 1 }}>{recordingLabel(r)}</Txt>
                    <Txt variant="caption">{formatDuration(r.durationMs)}</Txt>
                  </Pressable>
                ))}
              </Card>
            )}

            <AudioRow id={clip.id} uri={clip.wavPath} durationMs={clip.durationMs} peaks={clip.waveform} />

            <Button
              big
              label={running ? 'Running…' : `Run ${ready.length} model${ready.length === 1 ? '' : 's'}`}
              icon={running ? undefined : Play}
              disabled={running || !ready.length}
              onPress={runAll}
            />

            {models.map((m) =>
              isReady(m.id) ? (
                <ModelCard key={m.id} name={m.name} status={status[m.id]} reference={reference} />
              ) : (
                <Card key={m.id} style={styles.dashed}>
                  <Txt variant="semibold">{m.name}</Txt>
                  <Txt variant="caption">Not downloaded</Txt>
                </Card>
              ),
            )}

            {reference && <Txt variant="caption">Struck through: differs from the reference</Txt>}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function ModelCard({ name, status, reference }: { name: string; status?: Status; reference: string | null }) {
  const done = status?.state === 'done' ? status.run : null
  const saved = status?.state === 'done' && status.saved
  const diff = done && reference !== null ? wordDiff(reference, done.text) : null

  return (
    <Card style={{ gap: 8 }}>
      <View style={styles.cardHead}>
        <Txt variant="semibold" style={{ flex: 1 }}>{name}</Txt>
        {done && <Txt variant="caption">{saved ? 'saved · ' : ''}{formatSeconds(done.transcribeMs)}{saved ? '' : ` · load ${formatSeconds(done.loadMs)}`}</Txt>}
        {diff && <Txt variant="semibold" style={styles.score}>{Math.round(diff.wer * 100)}% WER</Txt>}
      </View>

      {!status && <Txt variant="caption">Not run yet</Txt>}
      {status?.state === 'waiting' && <Txt variant="caption">Waiting…</Txt>}
      {status?.state === 'running' && (
        <View style={styles.cardHead}>
          <ActivityIndicator color={color.accent} />
          <Txt variant="caption">Transcribing… {Math.round(status.pct)}%</Txt>
        </View>
      )}
      {status?.state === 'error' && <Txt variant="caption" style={{ color: color.uncertainText }}>Failed: {status.message}</Txt>}

      {done && !done.text.trim() && <Txt variant="caption">(empty output)</Txt>}
      {done && done.text.trim() && (diff ? <DiffText tokens={diff.tokens} /> : <TermText words={done.words} terms={done.terms} fontSize={size.body} />)}
    </Card>
  )
}

function DiffText({ tokens }: { tokens: { text: string; ok: boolean }[] }) {
  return (
    <Text style={styles.diff}>
      {tokens.map((t, i) => (
        <Text key={i}>
          <Text style={t.ok ? undefined : styles.wrong}>{t.text}</Text>
          {i < tokens.length - 1 ? ' ' : ''}
        </Text>
      ))}
    </Text>
  )
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: space.screen, paddingBottom: 24, gap: space.gapL },
  clipHead: {
    flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: touch.min, padding: 14,
    backgroundColor: color.surface, borderRadius: radius.card, borderWidth: 1, borderColor: color.border,
  },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: touch.min },
  dashed: { borderStyle: 'dashed', borderColor: color.borderStrong, gap: 2 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  score: { backgroundColor: color.segmentBg, borderRadius: radius.chip, paddingHorizontal: 8, paddingVertical: 2 },
  diff: { fontFamily: font.body, fontSize: size.body, lineHeight: size.body * 1.65, color: color.ink },
  wrong: {
    color: color.uncertainText, backgroundColor: color.uncertainBg,
    textDecorationLine: 'line-through', textDecorationColor: color.uncertainAccent,
  },
})
