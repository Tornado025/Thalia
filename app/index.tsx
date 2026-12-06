import { router, useFocusEffect } from 'expo-router'
import { ChevronRight, Mic, PlayCircle, Search } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { ActivityIndicator, Alert, Modal, Pressable, SectionList, StyleSheet, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { engineKind } from '@/asr'
import { audioFileExists, hasRoomToRecord } from '@/audio/paths'
import { usePlayback } from '@/audio/player'
import { deleteRecording, listRecordings, type Recording } from '@/db/recordings'
import { models, modelById, type ModelInfo } from '@/models/manifest'
import { useModels } from '@/models/store'
import { transcribeRecording } from '@/state/transcribe'
import { useSettings } from '@/state/useSettings'
import { Button, ChoiceSheet, DictateButton, RecordingRow, Txt, recordingLabel, type Choice } from '@/ui/components'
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

/** Home: record, switch model, demo clips, and every past recording. */
export default function HomeScreen() {
  const { activeModelId } = useSettings()
  const model = modelById(activeModelId)
  const { installed, refresh } = useModels()
  const ready = engineKind === 'mock' || (model ? installed[model.id] : false)

  const [query, setQuery] = useState('')
  const [recs, setRecs] = useState<Recording[] | null>(null)
  const load = useCallback(() => {
    listRecordings(query).then(setRecs)
  }, [query])
  useFocusEffect(
    useCallback(() => {
      load()
      refresh()
    }, [load, refresh]),
  )

  const [menuFor, setMenuFor] = useState<Recording | null>(null)
  const [pickModelFor, setPickModelFor] = useState<Recording | null>(null)
  const [busy, setBusy] = useState<{ model: string; pct: number } | null>(null)

  function startRecording() {
    if (!hasRoomToRecord()) return Alert.alert('Phone storage is full', 'Free about 20 MB to record.')
    router.push('/recording')
  }

  const menu: Choice[] = menuFor
    ? [
        {
          label: 'Re-transcribe',
          disabled: !audioFileExists(menuFor.wavPath),
          detail: audioFileExists(menuFor.wavPath) ? undefined : 'Audio missing',
          onPress: () => setPickModelFor(menuFor),
        },
        { label: 'Delete', destructive: true, onPress: () => confirmDelete(menuFor) },
      ]
    : []

  const modelChoices: Choice[] = pickModelFor
    ? models.map((m) => {
        const ok = engineKind === 'mock' || !!installed[m.id]
        const current = pickModelFor.modelId === m.id || pickModelFor.modelId === `mock:${m.id}`
        return {
          label: m.name,
          detail: !ok ? 'Not downloaded' : current ? 'Current' : undefined,
          disabled: !ok,
          onPress: () => confirmRetranscribe(pickModelFor, m),
        }
      })
    : []

  function confirmRetranscribe(r: Recording, m: ModelInfo) {
    Alert.alert(`Re-transcribe with ${m.name}?`, r.userCorrected ? 'Your corrections will be replaced.' : undefined, [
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
    Alert.alert(`Delete ${recordingLabel(r)}?`, undefined, [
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

  const header = (
    <View style={styles.head}>
      <View style={styles.titleRow}>
        <Txt variant="title">Thalia</Txt>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change model"
          onPress={() => router.push('/models')}
          style={({ pressed }) => [styles.modelBtn, pressed && { opacity: 0.8 }]}>
          <Txt variant="semibold" style={{ fontSize: 14 }} numberOfLines={1}>
            {model?.name ?? 'Choose model'}{engineKind === 'mock' ? ' · mock' : ''}
          </Txt>
          <ChevronRight size={16} color={color.ink} />
        </Pressable>
      </View>

      {ready ? (
        <View style={styles.micWrap}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Record"
            onPress={startRecording}
            style={({ pressed }) => [styles.ring2, pressed && { transform: [{ scale: 0.97 }] }]}>
            <View style={styles.ring1}>
              <View style={styles.mic}><Mic size={52} color={color.onAccent} strokeWidth={2} /></View>
            </View>
          </Pressable>
          <Txt variant="semibold" style={{ fontSize: 17 }}>Tap to record</Txt>
        </View>
      ) : (
        <View style={styles.noModel}>
          <Txt variant="semibold">{model?.name ?? 'The model'} isn’t downloaded</Txt>
          <Button big label="Download a model" onPress={() => router.push('/models')} style={{ alignSelf: 'stretch' }} />
        </View>
      )}

      <Pressable accessibilityRole="button" onPress={() => router.push('/demos')} style={styles.demoRow}>
        <PlayCircle size={20} color={color.accent} />
        <Txt variant="semibold" style={{ flex: 1 }}>Demo clips</Txt>
        <ChevronRight size={18} color={color.muted} />
      </Pressable>

      {(query || (recs && recs.length > 0)) && (
        <View style={styles.search}>
          <Search size={18} color={color.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search"
            placeholderTextColor={color.muted}
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Search recordings"
          />
          <DictateButton compact label="search" onText={(t) => setQuery(t.replace(/[.,!?]+$/, ''))} />
        </View>
      )}
    </View>
  )

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <SectionList
        sections={recs ? groupByDay(recs) : []}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={header}
        renderSectionHeader={({ section }) => <Txt variant="overline" style={styles.day}>{section.title}</Txt>}
        renderItem={({ item }) => <RecordingRow rec={item} onLongPress={() => setMenuFor(item)} />}
        ItemSeparatorComponent={() => <View style={{ height: space.gapS }} />}
        ListEmptyComponent={
          recs === null ? undefined : (
            <Txt variant="caption" style={{ textAlign: 'center', marginTop: 16 }}>
              {query ? `No matches for “${query}”` : 'No recordings yet'}
            </Txt>
          )
        }
      />

      <ChoiceSheet title={menuFor ? recordingLabel(menuFor) : null} choices={menu} onClose={() => setMenuFor(null)} />
      <ChoiceSheet title={pickModelFor ? 'Re-transcribe with' : null} choices={modelChoices} onClose={() => setPickModelFor(null)} />

      <Modal visible={busy !== null} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.overlayCard}>
            <ActivityIndicator color={color.accent} size="large" />
            <Txt variant="semibold">{busy?.model} · {Math.round(busy?.pct ?? 0)}%</Txt>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

const MIC = 140

const styles = StyleSheet.create({
  page: { paddingHorizontal: space.screen, paddingBottom: 32 },
  head: { gap: space.gapL, paddingTop: 8, paddingBottom: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  modelBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: touch.min, paddingLeft: 12, paddingRight: 8,
    borderRadius: radius.input, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border, flexShrink: 1,
  },
  micWrap: { alignItems: 'center', gap: 10, paddingVertical: 16 },
  ring2: { padding: 14, borderRadius: radius.pill, backgroundColor: color.ringOuter },
  ring1: { padding: 12, borderRadius: radius.pill, backgroundColor: color.ringInner },
  mic: { width: MIC, height: MIC, borderRadius: MIC / 2, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
  noModel: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  demoRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: touch.min + 4, paddingHorizontal: 14,
    borderRadius: radius.card, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border,
  },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: touch.min, paddingLeft: 12, paddingRight: 4,
    borderRadius: radius.input, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border,
  },
  searchInput: { flex: 1, fontFamily: font.body, fontSize: size.body, color: color.ink, paddingVertical: 10 },
  day: { marginTop: 18, marginBottom: 8 },
  overlay: { flex: 1, backgroundColor: color.scrim, alignItems: 'center', justifyContent: 'center', padding: space.screen },
  overlayCard: { backgroundColor: color.surface, borderRadius: radius.card, padding: 24, gap: 12, alignItems: 'center', alignSelf: 'stretch' },
})
