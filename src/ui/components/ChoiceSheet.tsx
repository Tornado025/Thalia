import { Modal, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { color, radius, space, touch } from '../theme'
import { Txt } from './Txt'

export type Choice = { label: string; detail?: string; destructive?: boolean; disabled?: boolean; onPress: () => void }

/**
 * Bottom sheet with big tappable rows. Used instead of Alert where there can be more than
 * three options (Android alerts show at most three buttons).
 */
export function ChoiceSheet({ title, message, choices, onClose }: {
  title: string | null
  message?: string
  choices: Choice[]
  onClose: () => void
}) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={title !== null} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
        <Txt variant="semibold" numberOfLines={2}>{title}</Txt>
        {message && <Txt variant="caption">{message}</Txt>}
        {choices.map((c) => (
          <Pressable
            key={c.label}
            accessibilityRole="button"
            accessibilityState={{ disabled: !!c.disabled }}
            disabled={c.disabled}
            onPress={() => {
              onClose()
              c.onPress()
            }}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.segmentBg }, c.disabled && { opacity: 0.5 }]}>
            <Txt variant="semibold" style={c.destructive ? styles.destructive : undefined}>{c.label}</Txt>
            {c.detail && <Txt variant="caption">{c.detail}</Txt>}
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" onPress={onClose} style={[styles.row, styles.cancel]}>
          <Txt variant="semibold">Cancel</Txt>
        </Pressable>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: color.scrim },
  sheet: {
    backgroundColor: color.surface, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card,
    paddingHorizontal: space.screen, paddingTop: 16, gap: 6,
  },
  row: { minHeight: touch.cta, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.input },
  cancel: { alignItems: 'center', backgroundColor: color.bg, marginTop: 4 },
  // recRed is too light on white for 4.5:1, so destructive rows are ink + underline instead.
  destructive: { textDecorationLine: 'underline' },
})
