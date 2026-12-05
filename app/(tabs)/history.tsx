import { router, useFocusEffect } from 'expo-router'
import { Mic, Search } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { ActivityIndicator, Alert, Modal, SectionList, StyleSheet, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { engineKind } from '@/asr'
import { audioFileExists } from '@/audio/paths'
import { usePlayback } from '@/audio/player'
import { deleteRecording, listRecordings, type Recording } from '@/db/recordings'
import { models, type ModelInfo } from '@/models/manifest'
import { useModels } from '@/models/store'
import { transcribeRecording } from '@/state/transcribe'
import { Button, ChoiceSheet, DictateButton, RecordingRow, TitleBlock, Txt, recordingLabel, type Choice } from '@/ui/components'
import { dayLabel } from '@/ui/format'
import { color, font, radius, size, space, touch } from '@/ui/theme'

function groupByDay(recs: Recording[]) {
  const groups: { title: string; data: Recording[] }[] = []
  for (const r of recs) {
    const title = dayLabel(r.createdAt)
    const last = groups[groups.length - 1]
    if (last?.title === title) last.data.push(r)
    else groups.push({ title, data: [r] })
  }
  return groups
}

export default function HistoryScreen() {
  const [query, setQuery] = useState('')
  const [recs, setRecs] = useState<Recording[] | null>(null)

  const load = useCallback(() => {
    listRecordings(query).then(setRecs)
  }, [query])
  useFocusEffect(load)

  const { installed } = useModels()
  const [menuFor, setMenuFor] = useState<Recording | null>(null)
  const [pickModelFor, setPickModelFor] = useState<Recording | null>(null)
  const [busy, setBusy] = useState<{ model: string; pct: number } | null>(null)

  const menu: Choice[] = menuFor
    ? [
        {
          label: 'Re-transcribe with another model',
          disabled: !audioFileExists(menuFor.wavPath),
          detail: audioFileExists(menuFor.wavPath) ? undefined : 'The audio for this recording is missing',
          onPress: () => setPickModelFor(menuFor),
        },
        { label: 'Delete recording', destructive: true, onPress: () => confirmDelete(menuFor) },
      ]
    : []

  const modelChoices: Choice[] = pickModelFor
    ? models.map((m) => {
        const ready = engineKind === 'mock' || !!installed[m.id]
        const current = pickModelFor.modelId === m.id || pickModelFor.modelId === `mock:${m.id}`
        return {
          label: m.name,
          detail: !ready ? 'Not on this phone' : current ? 'Used for the current transcript' : m.base,
          disabled: !ready,
          onPress: () => confirmRetranscribe(pickModelFor, m),
        }
      })
    : []

  function confirmRetranscribe(r: Recording, m: ModelInfo) {
    const warn = r.userCorrected
      ? 'This replaces the transcript and your corrections.'
      : 'This replaces the transcript.'
    Alert.alert(`Re-transcribe with ${m.name}?`, warn, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Re-transcribe', onPress: () => retranscribe(r, m) },
    ])
  }

  async function retranscribe(r: Recording, m: ModelInfo) {
    if (usePlayback.getState().id === r.id) usePlayback.getState().stop()
    setBusy({ model: m.name, pct: 0 })
    try {
      await transcribeRecording(r.id, (pct) => setBusy({ model: m.name, pct }), m.id)
      setBusy(null)
      router.push(`/transcript/${r.id}`)
    } catch (e) {
      setBusy(null)
      Alert.alert('Transcription failed', e instanceof Error ? e.message : String(e), [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Retry', onPress: () => retranscribe(r, m) },
      ])
    } finally {
      load()
    }
  }

  function confirmDelete(r: Recording) {
    Alert.alert(recordingLabel(r), 'Delete this recording and its audio?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: () => {
          if (usePlayback.getState().id === r.id) usePlayback.getState().stop()
          deleteRecording(r).then(load)
        },
      },
    ])
  }

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <SectionList
        sections={recs ? groupByDay(recs) : []}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          <View style={{ gap: 14, marginBottom: 4 }}>
            <TitleBlock title="History" subtitle="Every recording, with its audio and transcript" />
            <View style={styles.search}>
              <Search size={18} color={color.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search recordings"
                placeholderTextColor={color.muted}
                style={styles.searchInput}
                returnKeyType="search"
                autoCorrect={false}
                accessibilityLabel="Search recordings"
              />
              <DictateButton compact label="search" onText={(t) => setQuery(t.replace(/[.,!?]+$/, ''))} />
            </View>
          </View>
        }
        renderSectionHeader={({ section }) => <Txt variant="overline" style={{ marginTop: 10 }}>{section.title}</Txt>}
        renderItem={({ item }) => <RecordingRow rec={item} onLongPress={() => setMenuFor(item)} />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        ListEmptyComponent={
          recs === null ? undefined : query ? (
            <Txt variant="caption" style={{ textAlign: 'center', marginTop: 24 }}>No recordings match “{query}”</Txt>
          ) : (
            <View style={styles.empty}>
              <Txt variant="subTitle">No recordings yet</Txt>
              <Txt variant="caption" style={{ textAlign: 'center' }}>Record a clip or try a demo clip, and it shows up here with its transcript.</Txt>
              <Button label="Record" icon={Mic} onPress={() => router.navigate('/')} />
              <Button label="Try a demo clip" kind="secondary" onPress={() => router.push('/demos')} />
            </View>
          )
        }
      />

      <ChoiceSheet title={menuFor ? recordingLabel(menuFor) : null} choices={menu} onClose={() => setMenuFor(null)} />
      <ChoiceSheet
        title={pickModelFor ? 'Re-transcribe with…' : null}
        message={pickModelFor ? recordingLabel(pickModelFor) : undefined}
        choices={modelChoices}
        onClose={() => setPickModelFor(null)}
      />

      <Modal visible={busy !== null} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.overlayCard}>
            <ActivityIndicator color={color.ink} size="large" />
            <Txt variant="semibold">Transcribing with {busy?.model}…</Txt>
            <Txt variant="caption">{Math.round(busy?.pct ?? 0)}% · keep the app open</Txt>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { padding: space.screen, gap: 10 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: touch.min, paddingHorizontal: 12,
    borderRadius: radius.input, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border,
  },
  searchInput: { flex: 1, fontFamily: font.body, fontSize: size.body, color: color.ink, paddingVertical: 10 },
  empty: { alignItems: 'center', gap: 10, marginTop: 48 },
  overlay: { flex: 1, backgroundColor: color.scrim, alignItems: 'center', justifyContent: 'center', padding: space.screen },
  overlayCard: { backgroundColor: color.surface, borderRadius: radius.card, padding: 24, gap: 10, alignItems: 'center', alignSelf: 'stretch' },
})
