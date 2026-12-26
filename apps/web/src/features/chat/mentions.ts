import { callablesOf, findCallables, putName, typedName } from '@simple/chat-core'
import type { Conversation, Mentionable } from '@simple/contracts'
import { type RefObject, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useMe } from '../../app/session'

const NOBODY: never[] = []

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

  const callables = useMemo(
    () => callablesOf(conversation, members ?? NOBODY, me.id),
    [conversation, members, me.id],
  )
  const typed = callables.length > 0 ? typedName(text, caret) : undefined
  const start = typed === undefined ? -1 : caret - typed.length - 1
  const shown = typed !== undefined && dismissed !== start
  const options = useMemo(
    () => (shown ? findCallables(callables, typed) : NOBODY),
    [callables, typed, shown],
  )
  const active = Math.min(index, options.length - 1)

  const pick = (target: Mentionable) => {
    const next = putName(text, caret, typed ?? '', target.name)
    setText(next.text)
    setCaret(next.caret)
    setIndex(0)
    moveTo.current = next.caret
  }

  return {
    options,
    active,
    pick,
    /** Gọi mỗi khi con trỏ hoặc chữ đổi. */
    track: () => {
      const next = input.current?.selectionStart ?? 0
      // Gõ thêm chữ thì danh sách đổi, dòng đang chọn quay về dòng đầu.
      if (next !== caret) setIndex(0)
      setCaret(next)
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
