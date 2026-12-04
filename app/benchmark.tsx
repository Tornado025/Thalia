import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { Download, Play, Trash2 } from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import { Alert, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { engineKind } from '@/asr'
import { benchmarksCsv, realTimeFactor, type BenchmarkRow } from '@/bench/csv'
import { deviceName, runModel } from '@/bench/runner'
import { clearBenchmarks, insertBenchmark, listBenchmarks } from '@/db/benchmarks'
import { listRecordings } from '@/db/recordings'
import { models } from '@/models/manifest'
import { useModels } from '@/models/store'
import { Button, Card, Header, Segmented, Txt } from '@/ui/components'
import { space } from '@/ui/theme'

const CLIP_COUNTS = [1, 3, 5] as const

/** Dev screen (long-press the version on Models): load / transcribe / RTF per model → CSV. */
export default function BenchmarkScreen() {
  const { installed } = useModels()
  const [rows, setRows] = useState<BenchmarkRow[]>([])
  const [count, setCount] = useState<(typeof CLIP_COUNTS)[number]>(3)
  const [progress, setProgress] = useState<string | null>(null)
  const cancelled = useRef(false)
  const device = deviceName()

  useEffect(() => {
    listBenchmarks().then(setRows)
    return () => {
      cancelled.current = true
    }
  }, [])

  const ready = models.filter((m) => engineKind === 'mock' || installed[m.id])

  async function run() {
    const clips = (await listRecordings('', 50)).filter((r) => r.durationMs > 0).slice(0, count)
    if (!clips.length) return Alert.alert('No clips', 'Record at least one clip first.')
    cancelled.current = false
    const total = ready.length * clips.length
    let n = 0
    try {
      // Model-major order: each model is loaded cold once per clip, with a release before every load.
      for (const m of ready) {
        for (const clip of clips) {
          if (cancelled.current) return
          n++
          setProgress(`${m.name} · clip ${clips.indexOf(clip) + 1}/${clips.length} (${n}/${total})`)
          const r = await runModel(m, clip.wavPath)
          await insertBenchmark({
            device, modelId: m.id, clip: clip.id, audioMs: clip.durationMs, loadMs: r.loadMs,
            transcribeMs: r.transcribeMs, rtf: realTimeFactor(r.transcribeMs, clip.durationMs), text: r.rawText,
          })
          setRows(await listBenchmarks())
        }
      }
    } catch (e) {
      Alert.alert('Benchmark stopped', e instanceof Error ? e.message : String(e))
    } finally {
      setProgress(null)
    }
  }

  async function exportCsv() {
    const stamp = new Date().toISOString().slice(0, 10)
    const file = new File(Paths.cache, `thalia-benchmarks-${stamp}.csv`)
    file.create({ overwrite: true })
    await file.write(benchmarksCsv(rows))
    await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Export benchmarks' })
  }

  function clear() {
    Alert.alert('Delete all benchmark results?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await clearBenchmarks(); setRows([]) } },
    ])
  }

  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
      <Header title="Benchmark" />
      <ScrollView contentContainerStyle={styles.page}>
        <Txt variant="caption">
          {device} · engine: {engineKind} · {ready.length} model{ready.length === 1 ? '' : 's'} ready.
          Runs every model on your latest clips, loading each model cold.
        </Txt>

        <View style={{ gap: 6 }}>
          <Txt variant="overline">Latest clips</Txt>
          <Segmented
            options={CLIP_COUNTS.map((c) => ({ value: String(c), label: String(c), disabled: !!progress }))}
            value={String(count)}
            onChange={(v) => setCount(Number(v) as (typeof CLIP_COUNTS)[number])}
          />
        </View>

        <Button big label={progress ? 'Running…' : 'Run benchmark'} icon={progress ? undefined : Play} disabled={!!progress || !ready.length} onPress={run} />
        {progress && <Txt variant="caption">{progress}</Txt>}

        {models.map((m) => {
          const mine = rows.filter((r) => r.modelId === m.id && r.device === device)
          if (!mine.length) return null
          return (
            <Card key={m.id} style={{ gap: 4 }}>
              <Txt variant="semibold">{m.name}</Txt>
              <Txt variant="body">
                {mine.length} run{mine.length === 1 ? '' : 's'} · load {(avg(mine.map((r) => r.loadMs)) / 1000).toFixed(1)} s ·
                RTF {avg(mine.map((r) => r.rtf)).toFixed(2)}
              </Txt>
              <Txt variant="caption">RTF = transcribe time ÷ audio length. Below 1 is faster than real time.</Txt>
            </Card>
          )
        })}

        <View style={styles.row}>
          <Button label="Export CSV" kind="dark" icon={Download} disabled={!rows.length || !!progress} onPress={exportCsv} style={{ flex: 1 }} />
          <Button label="Clear" kind="secondary" icon={Trash2} disabled={!rows.length || !!progress} onPress={clear} style={{ flex: 1 }} />
        </View>
        <Txt variant="caption">{rows.length} result{rows.length === 1 ? '' : 's'} stored on this phone.</Txt>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: space.screen, paddingBottom: 24, gap: space.gapL },
  row: { flexDirection: 'row', gap: 10 },
})
