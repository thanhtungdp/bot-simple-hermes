import { api, canManageChannel, describeError } from '@simple/chat-core'
import type { Conversation, Topic } from '@simple/contracts'
import { Icon, IconButton, toast } from '@simple/ui-web'
import { useRef, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { useColumns } from '../../lib/use-media'
import { TopicMenu } from '../topics/topic-menu'

/** Tên thread ở đầu khung. Bấm đúp để đổi tên ngay tại chỗ, nút bên cạnh mở các việc còn lại. */
export function ThreadTitle({ conversation, topic }: { conversation: Conversation; topic: Topic }) {
  const { t } = useLocale()
  // Màn hình nhỏ không đủ chỗ cho nút riêng, nên bấm vào tên là mở menu.
  const phone = useColumns() === 1
  const me = useMe()
  const canManage = canManageChannel(me, conversation) || topic.createdBy === me.id
  const [draft, setDraft] = useState<string>()
  /** Tên vừa lưu, hiện ngay trong lúc chờ máy chủ báo lại. */
  const [saved, setSaved] = useState<{ from: string; to: string }>()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const title = saved?.from === topic.title ? saved.to : topic.title

  const save = async () => {
    const next = draft?.trim()
    setDraft(undefined)
    if (!next || next === title) return
    setSaved({ from: topic.title, to: next })
    try {
      await api.updateTopic(topic.id, { title: next })
    } catch (error) {
      setSaved(undefined)
      toast(describeError(t, error))
    }
  }
  if (draft !== undefined) {
    return (
      <input
        // biome-ignore lint/a11y/noAutofocus: vừa bấm đúp vào chính chỗ này để gõ
        autoFocus
        aria-label={t('work.name')}
        value={draft}
        maxLength={80}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => void save()}
        onKeyDown={(event) => {
          // Đang gõ dấu tiếng Việt thì Enter là chốt chữ, chưa phải lưu.
          if (event.nativeEvent.isComposing) return
          if (event.key === 'Enter') event.currentTarget.blur()
          if (event.key === 'Escape') setDraft(undefined)
        }}
        className="-mx-2 w-full max-w-120 min-w-0 rounded-lg bg-secondary px-2 font-bold outline-2 outline-accent"
      />
    )
  }
  return (
    <div ref={box} className="flex min-w-0 items-center gap-1">
      <h1
        className="truncate font-bold"
        title={canManage ? t('work.renameHint') : undefined}
        onDoubleClick={() => canManage && setDraft(title)}
      >
        {phone ? (
          <button
            type="button"
            aria-haspopup="menu"
            onClick={() => setOpen(true)}
            className="flex min-h-8 max-w-full items-center gap-1"
          >
            <span className="truncate">{title}</span>
            <Icon name="chevronDown" size={14} />
          </button>
        ) : (
          title
        )}
      </h1>
      {!phone && (
        <IconButton
          icon="more"
          label={t('work.actions', { name: title })}
          aria-haspopup="menu"
          onClick={() => setOpen(true)}
          className="-my-2 size-8! shrink-0 [&>svg]:size-4.5"
        />
      )}
      {open && (
        <TopicMenu
          conversation={conversation}
          topic={topic}
          anchor={box.current}
          onRename={() => setDraft(title)}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  )
}
