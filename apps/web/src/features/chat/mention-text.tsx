import type { Mention } from '@simple/contracts'
import { findMentions } from '@simple/contracts/mentions'
import type { ReactNode } from 'react'

export function MentionText({ text, mentions }: { text: string; mentions: Mention[] | undefined }) {
  if (!mentions?.length) return text
  const parts: ReactNode[] = []
  let from = 0
  for (const { start, end } of findMentions(text, mentions)) {
    parts.push(
      text.slice(from, start),
      <strong key={start} className="font-semibold underline decoration-accent decoration-2">
        {text.slice(start, end)}
      </strong>,
    )
    from = end
  }
  return [...parts, text.slice(from)]
}
