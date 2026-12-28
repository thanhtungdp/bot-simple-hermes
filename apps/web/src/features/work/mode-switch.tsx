import { chatPlace, chatUnread, setWorkMode, topicKey, workMode } from '@simple/chat-core'
import { useNavigate, useParams } from 'react-router'
import { useStore } from 'zustand'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { placePath } from '../../lib/paths'
import { newPath, panes, spotKey, spotPath } from './panes'
import { Segments } from './segments'
import { useBots } from './use-bots'

/** Đổi giữa Nhắn tin và Làm việc. Bên đang khuất mà có mục mới thì hiện chấm, để không bỏ sót. */
export function ModeSwitch() {
  const { t } = useLocale()
  const engine = useEngine()
  const navigate = useNavigate()
  const { id } = useParams()
  const working = useStore(workMode, ({ on }) => on)
  const unread = useChat(({ conversations }) =>
    conversations.some((room) => !room.muted && chatUnread(room) > 0),
  )
  const bots = useBots()
  const waiting = bots.some(({ threads }) =>
    threads.some(({ state }) => state === 'wait' || state === 'done'),
  )

  /** Thread chỉ xem được ở Làm việc, nên đổi bên thì khung chat cũng phải rời khỏi nó. */
  const change = (on: boolean) => {
    setWorkMode({ on })
    const { conversations } = engine.store.getState()
    const room = conversations.find((item) => item.id === id)
    if (!id || !room?.agent) return
    if (!on) {
      navigate(placePath(chatPlace(room, engine.trail.placeOf(id))))
      return
    }
    // Quay lại đúng khung đang làm dở, không có thì mở thread mới nhất của bot đang xem.
    const { spots, active } = panes.getState()
    const kept = spots.find((spot) => spotKey(spot) === active)
    const alive = conversations
      .find((item) => item.id === kept?.conversationId)
      ?.topics.some((topic) => topic.task && topicKey(topic) === kept?.topicId)
    if (kept && (alive || kept.fresh)) return navigate(spotPath(kept))
    const latest = bots.find(({ conversation }) => conversation?.id === id)?.threads[0]
    if (latest) navigate(spotPath({ conversationId: id, topicId: latest.topicId, fresh: false }))
    else navigate(newPath(id))
  }
  return (
    <Segments
      label={t('work.mode')}
      options={[
        { value: 'chat', label: t('work.chat'), icon: 'chat', news: working && unread },
        { value: 'work', label: t('work.work'), icon: 'briefcase', news: !working && waiting },
      ]}
      value={working ? 'work' : 'chat'}
      onChange={(value) => change(value === 'work')}
    />
  )
}
