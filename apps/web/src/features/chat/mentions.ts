import type { Conversation, Mentionable } from '@simple/contracts'
import { searchKey } from '@simple/i18n'
import { type RefObject, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useMe } from '../../app/session'

const SHOWN = 8
/** Từ dấu @ gần nhất tới con trỏ. Tên có dấu cách nên không dừng ở dấu cách. */
const TYPING = /(?:^|[^\p{L}\p{N}_])@([^@\n]{0,40})$/u

/** Gợi ý người và bot khi gõ @. */
export function useMentions(
  conversation: Conversation,
  text: string,
  input: RefObject<HTMLTextAreaElement | null>,
  setText: (text: string) => void,
) {
  const me = useMe()
  const members = useChat((state) => state.members[conversation.id])
  const [caret, setCaret] = useState(0)
  const [index, setIndex] = useState(0)
  /** Người dùng đã bấm Esc cho dấu @ ở vị trí này. */
  const [dismissed, setDismissed] = useState<number>()

  /** Đặt con trỏ ngay khi ô nhập nhận chữ mới, để người gõ nhanh không bị nhảy chữ. */
  const moveTo = useRef<number>(undefined)
  useLayoutEffect(() => {
    if (moveTo.current === undefined) return
    input.current?.focus()
    input.current?.setSelectionRange(moveTo.current, moveTo.current)
    moveTo.current = undefined
  }, [input, text])

  const people = useMemo<Mentionable[]>(
    () =>
      conversation.kind === 'channel'
        ? [
            ...conversation.agents.map(({ id, name }) => ({ kind: 'agent' as const, id, name })),
            ...(members ?? [])
              .filter(({ id }) => id !== me.id)
              .map(({ id, name }) => ({ kind: 'user' as const, id, name })),
          ]
        : [],
    [conversation, members, me.id],
  )
  const typed = people.length > 0 ? TYPING.exec(text.slice(0, caret))?.[1] : undefined
  const start = typed === undefined ? -1 : caret - typed.length - 1
  const options =
    typed === undefined || dismissed === start
      ? []
      : people.filter(({ name }) => searchKey(name).includes(searchKey(typed))).slice(0, SHOWN)
  const active = Math.min(index, options.length - 1)

  const pick = (target: Mentionable) => {
    const before = `${text.slice(0, start)}@${target.name} `
    setText(before + text.slice(caret).trimStart())
    setCaret(before.length)
    setIndex(0)
    moveTo.current = before.length
  }

  return {
    options,
    active,
    pick,
    /** Gọi mỗi khi con trỏ hoặc chữ đổi. */
    track: () => {
      setCaret(input.current?.selectionStart ?? 0)
    },
    /** Trả về `true` khi phím này thuộc về bảng gợi ý. */
    onKey(key: string): boolean {
      const chosen = options[active]
      if (!chosen) return false
      if (key === 'ArrowDown') setIndex((active + 1) % options.length)
      else if (key === 'ArrowUp') setIndex((active - 1 + options.length) % options.length)
      else if (key === 'Enter' || key === 'Tab') pick(chosen)
      else if (key === 'Escape') setDismissed(start)
      else return false
      return true
    },
  }
}
