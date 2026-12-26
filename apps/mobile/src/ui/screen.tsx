import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocale } from '../state/locale'
import { makeStyles, useLook } from '../state/theme'
import { IconButton } from './button'
import { Capsule, FloatRow, TopFade, useFloatHeight } from './float'
import { Txt } from './text'

const useStyles = makeStyles((look) => ({
  page: { flex: 1, backgroundColor: look.wall },
  plain: { backgroundColor: look.surface },
  head: { position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'box-none' },
  title: { flex: 1 },
  root: { paddingHorizontal: 6 },
  body: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 14, gap: 14 },
  bar: { paddingHorizontal: 14, paddingTop: 10, backgroundColor: look.surface },
  card: { borderRadius: 22, padding: 18, gap: 12, backgroundColor: look.surface },
}))

/**
 * Trang phụ có nút quay lại. `fill` là khi bên trong đã có danh sách tự cuộn: cả trang nền trắng.
 * Trang còn lại xếp nội dung vào các hộp trắng (`Card`) trên nền màu của theme.
 */
export function Screen(props: {
  title: string
  aside?: ReactNode
  fill?: boolean
  onBack?: () => void
  /** Trang gốc của một tab, không có gì để quay lại. */
  root?: boolean
  children: ReactNode
}) {
  const { t } = useLocale()
  const styles = useStyles()
  const look = useLook()
  const { bottom } = useSafeAreaInsets()
  const head = useFloatHeight()
  return (
    <View style={[styles.page, props.fill && styles.plain, props.fill && { paddingTop: head }]}>
      {props.fill ? (
        props.children
      ) : (
        <KeyboardAwareScrollView
          bottomOffset={112}
          contentContainerStyle={[
            styles.body,
            { paddingTop: head + 6, paddingBottom: bottom + 24 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {props.children}
        </KeyboardAwareScrollView>
      )}
      {!props.fill && <TopFade color={look.wall} height={head + 6} />}
      <View style={styles.head}>
        <FloatRow>
          {!props.root && (
            <Capsule>
              <IconButton
                icon="back"
                label={t('common.back')}
                onPress={props.onBack ?? (() => router.back())}
              />
            </Capsule>
          )}
          <Txt
            size={props.root ? 26 : 20}
            weight={700}
            style={[styles.title, props.root && styles.root]}
            accessibilityRole="header"
          >
            {props.title}
          </Txt>
          {props.aside}
        </FloatRow>
      </View>
    </View>
  )
}

/** Nút chính nằm dưới đáy, trong tầm ngón cái, và trồi lên theo bàn phím. */
export function BottomBar({ children }: { children: ReactNode }) {
  const styles = useStyles()
  const { bottom } = useSafeAreaInsets()
  return (
    <KeyboardStickyView offset={{ closed: 0, opened: bottom }}>
      <View style={[styles.bar, { paddingBottom: bottom + 10 }]}>{children}</View>
    </KeyboardStickyView>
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
