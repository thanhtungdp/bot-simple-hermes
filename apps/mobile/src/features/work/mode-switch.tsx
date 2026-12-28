import { chatPlace, chatUnread, setWorkMode } from '@simple/chat-core'
import { useDraftRoom, useGo, useOpenRoom } from '../../lib/go'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { usePanes } from '../../state/panes'
import { Segments } from '../../ui/segments'
import { useBots, useWorking } from './use-work'

/** Đổi giữa Nhắn tin và Làm việc. Bên đang khuất mà có mục mới thì hiện chấm, để không bỏ sót. */
export function ModeSwitch({ icons }: { icons: boolean }) {
  const { t } = useLocale()
  const engine = useEngine()
  const go = useGo()
  const { wide } = usePanes()
  const opened = useOpenRoom()
  const drafting = useDraftRoom()
  const working = useWorking()
  const bots = useBots()
  const unread = useChat(({ conversations }) =>
    conversations.some((room) => !room.muted && chatUnread(room) > 0),
  )
  const waiting = bots.some(({ threads }) =>
    threads.some(({ state }) => state === 'wait' || state === 'done'),
  )
  /** Hai cột thì khung bên phải cũng phải đổi theo, vì thread chỉ xem được ở Làm việc. */
  const change = (on: boolean) => {
    if (on === working) return
    setWorkMode({ on })
    const room = engine.store.getState().conversations.find(({ id }) => id === (opened ?? drafting))
    if (!wide || !room?.agent) return
    if (!on) return go.chat(chatPlace(room, engine.trail.placeOf(room.id)))
    const thread = bots.find(({ conversation }) => conversation?.id === room.id)?.threads[0]
    if (thread) go.chat({ conversationId: room.id, topicId: thread.topicId })
    else go.newThread(room.id)
  }
  return (
    <Segments
      small
      label={t('work.mode')}
      items={[
        {
          value: 'chat',
          label: t('work.chat'),
          icon: icons ? 'chat' : undefined,
          news: working && unread,
        },
        {
          value: 'work',
          label: t('work.work'),
          icon: icons ? 'briefcase' : undefined,
          news: !working && waiting,
        },
      ]}
      value={working ? 'work' : 'chat'}
      onChange={(value) => change(value === 'work')}
    />
  )
}
