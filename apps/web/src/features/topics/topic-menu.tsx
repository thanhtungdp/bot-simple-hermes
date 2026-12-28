import { api, canManageChannel, describeError } from '@simple/chat-core'
import type { Conversation, Topic } from '@simple/contracts'
import { type HoldAction, HoldMenu, toast } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { copyText } from '../../lib/copy'
import { ConfirmDialog } from '../settings/confirm-dialog'
import { TopicDialog } from './topic-dialog'

/** Mở khi giữ vào một topic. Ai cũng tắt báo được, phần còn lại dành cho người mở topic và quản lý. */
export function TopicMenu({
  conversation,
  topic,
  anchor,
  onRename,
  onClose,
}: {
  conversation: Conversation
  topic: Topic
  anchor: Element | null
  /** Đổi tên ngay tại chỗ. Bỏ trống thì mở hộp nhập tên. */
  onRename?: () => void
  onClose: () => void
}) {
  const { t } = useLocale()
  const me = useMe()
  const [step, setStep] = useState<'menu' | 'edit' | 'delete'>('menu')
  const { id, title, number, general, pinned, muted, closed, createdBy } = topic
  const task = topic.task === true
  // Chỉ bot mới có chế độ Làm việc, và máy chủ cũ chưa phân biệt được.
  const movable = Boolean(conversation.agent) && topic.task !== undefined && !general
  const canManage = canManageChannel(me, conversation) || (createdBy === me.id && !general)

  // Máy chủ báo lại cho mọi người trong kênh, nên danh sách tự cập nhật.
  const act = (task: () => Promise<unknown>) => async () => {
    onClose()
    try {
      await task()
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  if (step === 'edit') {
    return <TopicDialog conversationId={conversation.id} topic={topic} onClose={onClose} />
  }
  if (step === 'delete') {
    return (
      <ConfirmDialog
        danger
        title={t(task ? 'work.delete' : 'topic.delete')}
        body={t('topic.deleteConfirm', { name: title })}
        action={t(task ? 'work.delete' : 'topic.delete')}
        onConfirm={async () => {
          await api.deleteTopic(id)
          onClose()
        }}
        onClose={onClose}
      />
    )
  }
  const actions: (HoldAction | false)[] = [
    canManage &&
      !general && {
        icon: 'pin',
        label: t(pinned ? 'topic.unpin' : 'topic.pin'),
        onClick: act(() => api.updateTopic(id, { pinned: !pinned })),
      },
    canManage && {
      icon: 'pencil',
      label: t(task ? 'work.rename' : 'topic.edit'),
      onClick: () => {
        if (!onRename) return setStep('edit')
        onClose()
        onRename()
      },
    },
    canManage &&
      movable && {
        icon: task ? 'chat' : 'briefcase',
        label: t(task ? 'work.toChat' : 'work.toWork'),
        onClick: act(async () => {
          await api.updateTopic(id, { task: !task })
          toast(t(task ? 'work.toChatDone' : 'work.toWorkDone'))
        }),
      },
    {
      icon: muted ? 'bell' : 'bellOff',
      label: t(muted ? 'topic.unmute' : 'topic.mute'),
      onClick: act(() => api.muteTopic(id, !muted)),
    },
    canManage && {
      icon: 'lock',
      label: t(
        task ? (closed ? 'work.reopen' : 'work.close') : closed ? 'topic.reopen' : 'topic.close',
      ),
      onClick: act(() => api.updateTopic(id, { closed: !closed })),
    },
    conversation.agents.length > 0 &&
      me.permissions.includes('agents.manage') &&
      !task && {
        icon: 'key',
        label: t('topic.copyNumber'),
        onClick: act(() =>
          copyText(t, String(number), t('token.threadCopied', { id: String(number) })),
        ),
      },
    canManage &&
      !general && {
        icon: 'trash',
        label: t(task ? 'work.delete' : 'topic.delete'),
        danger: true,
        onClick: () => setStep('delete'),
      },
  ]
  return (
    <HoldMenu
      label={t(task ? 'work.actions' : 'topic.actions', { name: title })}
      moreLabel={t('message.more')}
      anchor={anchor}
      actions={actions.filter((action) => action !== false)}
      onClose={onClose}
    />
  )
}
