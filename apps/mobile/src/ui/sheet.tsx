import type { ReactNode } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocale } from '../state/locale'
import { makeStyles, useLook } from '../state/theme'
import { Icon, type IconName } from './icon'
import { Press } from './press'
import { Txt } from './text'

const useStyles = makeStyles((look) => ({
  back: { position: 'absolute', inset: 0, backgroundColor: look.overlay },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '82%',
    alignSelf: 'center',
    marginTop: 'auto',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 8,
    backgroundColor: look.surface,
  },
  grip: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 6,
    backgroundColor: look.line,
  },
  title: { paddingHorizontal: 22, paddingVertical: 8 },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 22,
  },
}))

/** Tấm trượt lên từ đáy, trong tầm ngón cái. Nút quay lại của máy sẽ đóng nó. */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title?: string
  onClose: () => void
  children: ReactNode
}) {
  const { t } = useLocale()
  const styles = useStyles()
  const { bottom } = useSafeAreaInsets()
  return (
    <Modal transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Animated.View entering={FadeIn.duration(140)} style={styles.back}>
        <Pressable style={{ flex: 1 }} accessibilityLabel={t('common.close')} onPress={onClose} />
      </Animated.View>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, pointerEvents: 'box-none' }}>
        <Animated.View entering={SlideInDown.duration(220)} style={styles.sheet}>
          <View style={styles.grip} />
          {title && (
            <Txt size={18} weight={700} accessibilityRole="header" style={styles.title}>
              {title}
            </Txt>
          )}
          <ScrollView
            contentContainerStyle={{ paddingBottom: bottom + 10 }}
            bounces={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

export interface Action {
  icon: IconName
  label: string
  onPress: () => void
  danger?: boolean
}

export function ActionRow({ icon, label, onPress, danger }: Action) {
  const look = useLook()
  const styles = useStyles()
  return (
    <Press onPress={onPress} style={styles.row}>
      <Icon name={icon} color={danger ? look.danger : look.muted} />
      <Txt tone={danger ? 'danger' : 'ink'}>{label}</Txt>
    </Press>
  )
}
