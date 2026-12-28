import { api, canManageChannel } from '@simple/chat-core'
import type { Conversation, Topic } from '@simple/contracts'
import { useState } from 'react'
import { useAct } from '../../lib/act'
import { useConfirm } from '../../lib/confirm'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { type Action, ActionRow, Sheet } from '../../ui/sheet'
import { toast } from '../../ui/toast'
import { TopicForm } from './topic-form'

/** Mở khi giữ vào một topic. Ai cũng tắt báo được, phần còn lại dành cho người mở topic và quản lý. */
export function TopicMenu({
  conversation,
  topic,
  onClose,
}: {
  conversation: Conversation
  topic: Topic
  onClose: () => void
}) {
  const { t } = useLocale()
  const me = useMe()
  const act = useAct()
  const confirm = useConfirm()
  const [editing, setEditing] = useState(false)
  const { id, title, general, pinned, muted, closed, createdBy } = topic
  const task = topic.task === true
  // Chỉ bot mới có chế độ Làm việc, và máy chủ cũ chưa phân biệt được.
  const movable = Boolean(conversation.agent) && topic.task !== undefined && !general
  const canManage = canManageChannel(me, conversation) || (createdBy === me.id && !general)
  if (editing) {
    return <TopicForm conversationId={conversation.id} topic={topic} onClose={onClose} />
  }
  // Máy chủ báo lại cho mọi người trong kênh, nên danh sách tự cập nhật.
  const then = (task: () => Promise<unknown>) => () => {
    onClose()
    void act(task)
  }
  const remove = () => {
    onClose()
    confirm({
      title: t(task ? 'work.delete' : 'topic.delete'),
      body: t('topic.deleteConfirm', { name: title }),
      action: t(task ? 'work.delete' : 'topic.delete'),
      onConfirm: () => void act(() => api.deleteTopic(id)),
    })
  }
  const actions: (Action | false)[] = [
    canManage && {
      icon: 'pencil',
      label: t(task ? 'work.rename' : 'topic.edit'),
      onPress: () => setEditing(true),
    },
    canManage &&
      !general && {
        icon: 'pin',
        label: t(pinned ? 'topic.unpin' : 'topic.pin'),
        onPress: then(() => api.updateTopic(id, { pinned: !pinned })),
      },
    canManage &&
      movable && {
        icon: task ? 'chat' : 'briefcase',
        label: t(task ? 'work.toChat' : 'work.toWork'),
        onPress: then(async () => {
          await api.updateTopic(id, { task: !task })
          toast(t(task ? 'work.toChatDone' : 'work.toWorkDone'))
        }),
      },
    {
      icon: muted ? 'bell' : 'bellOff',
      label: t(muted ? 'topic.unmute' : 'topic.mute'),
      onPress: then(() => api.muteTopic(id, !muted)),
    },
    canManage && {
      icon: 'lock',
      label: t(
        task ? (closed ? 'work.reopen' : 'work.close') : closed ? 'topic.reopen' : 'topic.close',
      ),
      onPress: then(() => api.updateTopic(id, { closed: !closed })),
    },
    canManage &&
      !general && {
        icon: 'trash',
        label: t(task ? 'work.delete' : 'topic.delete'),
        danger: true,
        onPress: remove,
      },
  ]
  return (
    <Sheet title={task ? title : `${topic.icon} ${title}`} onClose={onClose}>
      {actions
        .filter((action) => action !== false)
        .map((action) => (
          <ActionRow key={action.label} {...action} />
        ))}
    </Sheet>
  )
}
