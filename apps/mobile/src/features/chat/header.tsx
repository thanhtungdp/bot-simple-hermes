import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { Dots } from '../../ui/dots'
import { Capsule, FLOAT, FloatRow } from '../../ui/float'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'

const useStyles = makeStyles(() => ({
  middle: { flex: 1, alignItems: 'center' },
  start: { alignItems: 'flex-start' },
  title: { maxWidth: '100%' },
  press: {
    minWidth: 150,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: FLOAT,
    borderRadius: FLOAT / 2,
    paddingLeft: 6,
    paddingRight: 18,
  },
  faceless: { paddingLeft: 18 },
  words: { flexShrink: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  actions: { paddingHorizontal: 2 },
}))

/** Đầu khung chat: ba viên nang nổi, tin nhắn trôi bên dưới. */
export function Header(props: {
  title: string
  detail: string
  /** Ai đang trả lời, hiện thay cho dòng phụ. */
  activity: string | null
  face?: ReactNode
  showBack: boolean
  onPress?: (() => void) | undefined
  /** Bấm vào tên là mở ra một danh sách để chọn. */
  picks?: boolean
  actions?: ReactNode
}) {
  const { t } = useLocale()
  const { muted } = useLook()
  const styles = useStyles()
  const { title, detail, activity, face } = props
  return (
    <FloatRow>
      {props.showBack && (
        <Capsule>
          <IconButton icon="back" label={t('common.back')} onPress={() => router.back()} />
        </Capsule>
      )}
      <View style={[styles.middle, !props.showBack && styles.start]} pointerEvents="box-none">
        <Capsule style={styles.title}>
          <Press
            disabled={!props.onPress}
            onPress={props.onPress}
            style={[styles.press, !face && styles.faceless]}
          >
            {face}
            <View style={styles.words}>
              <View style={styles.line}>
                <Txt
                  size={16}
                  weight={700}
                  numberOfLines={1}
                  accessibilityRole="header"
                  style={{ flexShrink: 1 }}
                >
                  {title}
                </Txt>
                {props.picks && <Icon name="chevronDown" size={16} color={muted} />}
              </View>
              <View style={styles.line}>
                <Txt
                  size={12.5}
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
        </Capsule>
      </View>
      {props.actions && <Capsule style={styles.actions}>{props.actions}</Capsule>}
    </FloatRow>
  )
}
