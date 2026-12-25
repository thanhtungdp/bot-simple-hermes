import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocale } from '../state/locale'
import { makeStyles } from '../state/theme'
import { IconButton } from './button'
import { Txt } from './text'

const useStyles = makeStyles((look) => ({
  page: { flex: 1, backgroundColor: look.wall },
  head: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6 },
  body: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 14, gap: 14 },
  card: { borderRadius: 22, padding: 18, gap: 12, backgroundColor: look.surface },
}))

/** Trang phụ có nút quay lại. `fill` là khi bên trong đã có danh sách tự cuộn. */
export function Screen(props: {
  title: string
  aside?: ReactNode
  fill?: boolean
  children: ReactNode
}) {
  const { t } = useLocale()
  const styles = useStyles()
  const { top, bottom } = useSafeAreaInsets()
  return (
    <View style={[styles.page, { paddingTop: top }]}>
      <View style={styles.head}>
        <IconButton icon="back" label={t('common.back')} onPress={() => router.back()} />
        <Txt size={20} weight={700} style={{ flex: 1 }} accessibilityRole="header">
          {props.title}
        </Txt>
        {props.aside}
      </View>
      {props.fill ? (
        props.children
      ) : (
        <KeyboardAwareScrollView
          bottomOffset={90}
          contentContainerStyle={[styles.body, { paddingBottom: bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
        >
          {props.children}
        </KeyboardAwareScrollView>
      )}
    </View>
  )
}

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  const styles = useStyles()
  return (
    <View style={styles.card}>
      {title && (
        <Txt weight={700} accessibilityRole="header">
          {title}
        </Txt>
      )}
      {children}
    </View>
  )
}
