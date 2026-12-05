import { router, useFocusEffect } from 'expo-router'
import { ArrowRight, Play } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { Alert, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { engineKind } from '@/asr'
import { getDemoRecording, type Recording } from '@/db/recordings'
import { addDemo, demos, type Demo } from '@/demos'
import { modelById } from '@/models/manifest'
import { useModels } from '@/models/store'
import { findTerms, lexicon, uniqueTerms } from '@/nlp'
import { transcribeRecording } from '@/state/transcribe'
import { useSettings } from '@/state/useSettings'
import { Button, Card, ChipRow, Header, Txt, Waveform } from '@/ui/components'
import { modelLabel } from '@/ui/components/RecordingRow'
import { formatDuration } from '@/ui/format'
import { space } from '@/ui/theme'

type Busy = { id: string; stage: string }

/** Real workshop clips from the test set, with human references, to try the models on. */
export default function DemosScreen() {
  const { activeModelId } = useSettings()
  const model = modelById(activeModelId)
  const { installed } = useModels()
  const ready = engineKind === 'mock' || (model ? installed[model.id] : false)
  const [added, setAdded] = useState<Record<string, Recording | null>>({})
  const [busy, setBusy] = useState<Busy | null>(null)

  const load = useCallback(() => {
    Promise.all(demos.map(async (d) => [d.id, await getDemoRecording(d.id)] as const)).then((rs) => setAdded(Object.fromEntries(rs)))
  }, [])
  useFocusEffect(load)

  async function run(d: Demo) {
    if (busy) return
    if (!ready) {
      Alert.alert('Download a model first', `${model?.name ?? 'The active model'} isn’t on this phone yet.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Go to Models', onPress: () => router.navigate('/models') },
      ])
      return
    }
    try {
      setBusy({ id: d.id, stage: 'Downloading…' })
      const id = await addDemo(d, (p) => setBusy({ id: d.id, stage: `Downloading… ${Math.round(p * 100)}%` }))
      setBusy({ id: d.id, stage: 'Transcribing…' })
      await transcribeRecording(id, (pct) => setBusy({ id: d.id, stage: `Transcribing… ${Math.round(pct)}%` }))
      router.push(`/transcript/${id}`)
    } catch (e) {
      Alert.alert('Demo failed', e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(null)
      load()
    }
  }

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
      <Header title="Demo clips" />
      <ScrollView contentContainerStyle={styles.page}>
        <Txt variant="caption" style={{ fontSize: 14 }}>
          Real workshop clips from the test set: speakers the models never heard in training, each with a human
          transcript to score against. Audio downloads on first use (under 1 MB each).
        </Txt>
        {demos.map((d) => {
          const rec = added[d.id]
          const terms = uniqueTerms(findTerms(d.reference, lexicon)).map((t) => t.term).slice(0, 5)
          const mine = busy?.id === d.id
          return (
            <Card key={d.id} style={{ gap: 10 }}>
              <View style={{ gap: 2 }}>
                <Txt variant="semibold">{d.title}</Txt>
                <Txt variant="caption">
                  {formatDuration(d.durationMs)} · {d.noise} noise
                  {rec?.modelId ? ` · last run: ${modelLabel(rec.modelId)}` : ''}
                </Txt>
              </View>
              <Waveform peaks={d.waveform} height={28} />
              <Txt variant="body" numberOfLines={2} style={{ fontSize: 14 }}>{d.reference}</Txt>
              {terms.length > 0 && <ChipRow labels={terms} />}
              <View style={styles.row}>
                <Button
                  label={mine ? busy!.stage : `Transcribe with ${model?.name ?? 'model'}`}
                  icon={mine ? undefined : Play}
                  loading={mine}
                  disabled={!!busy}
                  onPress={() => run(d)}
                  style={{ flex: 1 }}
                />
                {rec?.text ? (
                  <Button label="Open" kind="secondary" iconRight={ArrowRight} disabled={!!busy} onPress={() => router.push(`/transcript/${rec.id}`)} />
                ) : null}
              </View>
            </Card>
          )
        })}
        <Txt variant="caption">
          Source: YouTube videos by the channels named. Used for research evaluation only; not redistributed.
        </Txt>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: space.screen, paddingBottom: 24, gap: space.gapL },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
})
