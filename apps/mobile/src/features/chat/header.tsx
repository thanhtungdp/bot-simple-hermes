import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { Dots } from '../../ui/dots'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'

const useStyles = makeStyles((look) => ({
  bar: {
    backgroundColor: look.pane,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: look.line,
  },
  row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6 },
  title: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50 },
  words: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'center' },
}))

export function Header(props: {
  title: string
  detail: string
  /** Ai đang trả lời, hiện thay cho dòng phụ. */
  activity: string | null
  face?: ReactNode
  showBack: boolean
  onPress?: (() => void) | undefined
  actions?: ReactNode
  /** Nằm dưới hàng tên, ví dụ các topic. */
  children?: ReactNode
}) {
  const { t } = useLocale()
  const styles = useStyles()
  const { top } = useSafeAreaInsets()
  const { title, detail, activity } = props
  return (
    <View style={[styles.bar, { paddingTop: top }]}>
      <View style={[styles.row, !props.showBack && { paddingLeft: 14 }]}>
        {props.showBack && (
          <IconButton icon="back" label={t('common.back')} onPress={() => router.back()} />
        )}
        <Press disabled={!props.onPress} onPress={props.onPress} style={styles.title}>
          {props.face}
          <View style={styles.words}>
            <Txt size={17} weight={700} numberOfLines={1} accessibilityRole="header">
              {title}
            </Txt>
            <View style={styles.line}>
              <Txt
                size={13}
                weight={activity ? 600 : 400}
                tone={activity ? 'accent' : 'muted'}
                numberOfLines={1}
                style={{ flexShrink: 1 }}
              >
                {activity ?? detail}
              </Txt>
              {activity && <Dots />}
            </View>
          </View>
        </Press>
        {props.actions}
      </View>
      {props.children}
    </View>
  )
}
