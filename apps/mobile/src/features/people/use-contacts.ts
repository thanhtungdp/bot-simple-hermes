import { contactsOf } from '@simple/chat-core'
import { useMemo } from 'react'
import { useChat } from '../../state/chat'
import { useMe } from '../../state/session'

/** Mọi bot và đồng nghiệp, trừ mình và những ai trong `except`. */
export function useContacts(except?: ReadonlySet<string>) {
  const { id } = useMe()
  const agents = useChat((state) => state.agents)
  const people = useChat((state) => state.people)
  return useMemo(
    () => contactsOf(agents, people, new Set([id, ...(except ?? [])])),
    [agents, people, id, except],
  )
}
