import type { Emoji } from '@simple/contracts'
import { REACTIONS } from '@simple/contracts/limits'

const KEY = 'simple.emoji'

/** Cảm xúc dùng gần nhất trên máy này, hiện sẵn ở góc tin nhắn. */
export function readLastEmoji(): Emoji {
  const saved = globalThis.localStorage?.getItem(KEY)
  return REACTIONS.find((emoji) => emoji === saved) ?? '❤️'
}

export const saveLastEmoji = (emoji: Emoji) => globalThis.localStorage?.setItem(KEY, emoji)
