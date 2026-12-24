import type { Message } from '@simple/contracts'
import { Icon, type IconName, toast } from '@simple/ui-web'
import { type RefObject, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { api } from '../../lib/api'
import { copyText } from '../../lib/copy'
import { describeError } from '../../lib/describe-error'
import { placePath } from '../../lib/paths'

const MAX_NOTE = 1000
const MAX_ASK = 4000
const EDGE = 8
/** Đủ chỗ cho thanh nút ở phía trên đoạn chữ. */
const ROOM = 60

interface Picked {
  messageId: string
  text: string
  x: number
  /** Mép dưới của thanh nút khi nằm trên, hoặc mép trên khi nằm dưới đoạn chữ. */
  y: number
  below: boolean
}

const bubbleOf = (node: Node | null) =>
  (node instanceof Element ? node : node?.parentElement)?.closest('[data-bubble]')

/** Đoạn chữ đang bôi đen, khi nó nằm gọn trong một tin. */
function readSelection(frame: Element): Picked | null {
  const selection = getSelection()
  if (!selection || selection.isCollapsed) return null
  const text = selection.toString().trim()
  const bubble = bubbleOf(selection.anchorNode)
  if (!text || !bubble || !frame.contains(bubble) || !bubble.contains(selection.focusNode)) {
    return null
  }
  const messageId = bubble.closest('[data-message]')?.getAttribute('data-message')
  if (!messageId) return null
  const box = selection.getRangeAt(0).getBoundingClientRect()
  const area = frame.getBoundingClientRect()
  const below = box.top - ROOM < area.top
  return {
    messageId,
    text,
    x: box.left + box.width / 2,
    y: below ? Math.min(box.bottom + EDGE, area.bottom - ROOM) : box.top - EDGE,
    below,
  }
}

/** Chỉ hiện khi đã thả chuột, và biến mất khi bỏ chọn, cuộn hoặc bấm Escape. */
function usePicked(frame: RefObject<HTMLElement | null>) {
  const [picked, setPicked] = useState<Picked | null>(null)
  useEffect(() => {
    const hide = () => setPicked(null)
    const show = () => {
      // Trình duyệt cập nhật vùng chọn sau khi báo thả chuột.
      setTimeout(() => setPicked(frame.current && readSelection(frame.current)))
    }
    const onChange = () => {
      if (getSelection()?.isCollapsed !== false) hide()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide()
      else if (event.shiftKey) show()
    }
    document.addEventListener('pointerup', show)
    document.addEventListener('keyup', onKey)
    document.addEventListener('selectionchange', onChange)
    document.addEventListener('scroll', hide, true)
    return () => {
      document.removeEventListener('pointerup', show)
      document.removeEventListener('keyup', onKey)
      document.removeEventListener('selectionchange', onChange)
      document.removeEventListener('scroll', hide, true)
    }
  }, [frame])
  return picked
}

/** Bôi đen một đoạn trong tin: lưu thành ghi chú, hỏi thêm trong luồng, hoặc chép. */
export function SelectionMenu({
  conversationId,
  frame,
}: {
  conversationId: string
  frame: RefObject<HTMLElement | null>
}) {
  const picked = usePicked(frame)
  const message = useChat((state) =>
    picked ? state.messages[conversationId]?.find(({ id }) => id === picked.messageId) : undefined,
  )
  if (!picked || !message) return null
  return createPortal(<Bar picked={picked} message={message} />, document.body)
}

function Bar({ picked, message }: { picked: Picked; message: Message }) {
  const { t } = useLocale()
  const engine = useEngine()
  const navigate = useNavigate()
  const canWrite = useMe().permissions.includes('chat.write')
  const { text, x, y, below } = picked

  const finish = async (task: () => unknown) => {
    getSelection()?.removeAllRanges()
    try {
      await task()
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  const note = async () => {
    const { conversationId } = message
    await api.addToBoard(conversationId, { kind: 'note', text: text.slice(0, MAX_NOTE) })
    toast(t('selection.noted'))
  }
  const ask = () => {
    const threadId = message.threadId ?? message.id
    engine.drafts.append(threadId, `“${text.slice(0, MAX_ASK)}”\n`)
    navigate(placePath({ ...message, threadId }))
  }
  const actions: [IconName, string, () => unknown][] = [
    ...(canWrite
      ? ([
          ['file', t('selection.note'), note],
          ['thread', t('selection.ask'), ask],
        ] as [IconName, string, () => unknown][])
      : []),
    ['copy', t('message.copy'), () => copyText(t, text, t('selection.copied'))],
  ]
  return (
    <div
      role="toolbar"
      aria-label={t('selection.actions')}
      style={{
        top: y,
        left: `clamp(190px, ${x}px, calc(100vw - 190px))`,
        translate: below ? '-50% 0' : '-50% -100%',
      }}
      className="fixed z-40 flex rounded-full border border-line bg-surface p-1 shadow-pop select-none"
    >
      {actions.map(([icon, label, onClick]) => (
        <button
          key={label}
          type="button"
          // Giữ nguyên phần đang bôi đen khi bấm.
          onPointerDown={(event) => event.preventDefault()}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => void finish(onClick)}
          className="flex min-h-10 items-center gap-2 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap hover:bg-hover"
        >
          <span className="text-accent">
            <Icon name={icon} size={16} />
          </span>
          {label}
        </button>
      ))}
    </div>
  )
}
