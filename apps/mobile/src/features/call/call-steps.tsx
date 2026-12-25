import { activeRun, recentSteps } from '@simple/chat-core'
import { ActivityIndicator, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useChat } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useLook } from '../../state/theme'
import { Dots } from '../../ui/dots'
import { Icon } from '../../ui/icon'
import { Txt } from '../../ui/text'

const row = { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' } as const

/** Bot đang làm gì, tóm gọn vài dòng. Việc xong thì mờ đi, việc đang làm nằm dưới cùng. */
export function CallSteps(props: { conversationId: string; topicId: string | null }) {
  const { conversationId, topicId } = props
  const { t } = useLocale()
  const look = useLook()
  const run = useChat((state) => activeRun(state.runs[conversationId], topicId))
  const writing = useChat((state) => Boolean(run && state.live[run.id]?.text))
  const rows = recentSteps(run?.steps ?? [])
  const busy = rows.some(({ status }) => status === 'running')
  const now = () => {
    if (!run) return t('call.doHear')
    if (writing) return t('call.doAnswer')
    return t(rows.length > 0 ? 'call.doNext' : 'call.doThink')
  }
  return (
    <View style={{ gap: 6, maxWidth: '100%' }}>
      {rows.map(({ id, key, icon, detail, status }) => (
        <Animated.View
          key={id}
          entering={FadeInDown.duration(180)}
          style={[row, status !== 'running' && { opacity: 0.6 }]}
        >
          {status === 'running' ? (
            <ActivityIndicator size={16} color={look.accent} />
          ) : (
            <Icon
              name={status === 'done' ? icon : 'alert'}
              size={16}
              color={status === 'failed' ? look.danger : look.accent}
            />
          )}
          <Txt
            size={14}
            weight={status === 'running' ? 600 : 400}
            numberOfLines={1}
            style={{ flexShrink: 1 }}
          >
            {t(key)}
            {detail && `: ${detail}`}
          </Txt>
        </Animated.View>
      ))}
      {!busy && (
        <View style={row}>
          <Txt size={14} weight={600}>
            {now()}
          </Txt>
          <Dots />
        </View>
      )}
    </View>
  )
}
