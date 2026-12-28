import type { BotThread, ThreadState } from '@simple/chat-core'
import * as Haptics from 'expo-haptics'
import { ActivityIndicator, View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles, OnSelected, useLook } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { BotFace } from '../../ui/faces'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'

export const THREAD_HEIGHT = 50

const useStyles = makeStyles((look) => ({
  row: {
    height: THREAD_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 14,
    paddingRight: 52,
  },
  /** Thẳng hàng với tên của tấm trượt. */
  alone: { paddingLeft: 22 },
  /** Thẳng hàng với tên bot ở dòng trên. */
  under: { paddingLeft: 68 },
  open: { backgroundColor: look.selected },
  more: { position: 'absolute', right: 6, top: 0, bottom: 0, justifyContent: 'center' },
  title: { flex: 1, minWidth: 0 },
  wait: {
    borderRadius: 11,
    paddingHorizontal: 9,
    paddingVertical: 3,
    backgroundColor: look.accent,
  },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: look.accent },
}))

export function Mark({ state }: { state: ThreadState }) {
  const { t } = useLocale()
  const { accent, danger } = useLook()
  const styles = useStyles()
  if (state === 'run') return <ActivityIndicator size="small" color={accent} />
  if (state === 'done') return <View style={styles.dot} />
  if (state === 'failed') return <Icon name="alert" size={18} color={danger} />
  if (state === 'queue') {
    return (
      <Txt size={13} tone="muted">
        {t('work.queue')}
      </Txt>
    )
  }
  if (state === 'old') return null
  return (
    <View style={styles.wait}>
      <Txt size={12} weight={700} tone="onAccent">
        {t('work.wait')}
      </Txt>
    </View>
  )
}

/** Một thread, dùng ở danh sách và ở bảng đổi thread. */
export function ThreadRow(props: {
  thread: BotThread
  /** Hiện mặt bot thay cho khoảng lùi vào. */
  showBot?: boolean
  /** Nằm dưới tên bot nên lùi vào. */
  under?: boolean
  open: boolean
  onPressIn?: () => void
  onPress: () => void
  /** Mở bảng tùy chọn: bấm nút ba chấm hoặc giữ tay. */
  onMore: () => void
}) {
  const { t } = useLocale()
  const { muted } = useLook()
  const styles = useStyles()
  const { thread, showBot, under, open, onMore } = props
  const { state, topic, conversation } = thread
  const { agent } = conversation
  const title = thread.title
  const fresh = state === 'wait' || state === 'done'
  return (
    <View>
      <Press
        accessibilityLabel={`${title}, ${showBot && agent ? `${agent.name}, ` : ''}${t(`work.${state}`)}`}
        accessibilityState={{ selected: open }}
        onPressIn={props.onPressIn}
        onPress={props.onPress}
        onLongPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
          onMore()
        }}
        style={[
          styles.row,
          under && styles.under,
          !under && !showBot && styles.alone,
          open && styles.open,
        ]}
      >
        <OnSelected when={open}>
          {showBot && agent && (
            <BotFace
              color={agent.color}
              shape={agent.shape}
              avatar={agent.avatar}
              mood={state === 'wait' ? 'ask' : 'idle'}
              size={32}
            />
          )}
          <Txt
            size={15.5}
            weight={fresh || open ? 600 : 400}
            numberOfLines={1}
            style={styles.title}
          >
            {title}
          </Txt>
          {topic.pinned && <Icon name="pin" size={13} color={muted} />}
          {/* Nằm trong nhóm Chờ bạn thì tên nhóm đã nói rồi. */}
          {!showBot && <Mark state={state} />}
        </OnSelected>
      </Press>
      <View style={styles.more}>
        <IconButton icon="more" faint label={t('work.actions', { name: title })} onPress={onMore} />
      </View>
    </View>
  )
}
