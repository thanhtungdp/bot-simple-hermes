import { dataApi } from '@simple/chat-core'
import type { SelectOption } from '@simple/ui-web'
import { useEffect, useMemo, useState } from 'react'
import { useChat } from '../../../app/chat-provider'

export interface Places {
  channels: SelectOption<string>[]
  bots: SelectOption<string>[]
}

/** Nhóm mà mình ở trong, và các bot được xem bộ dữ liệu này. */
export function usePlaces(baseId: string): Places {
  const conversations = useChat((state) => state.conversations)
  const agents = useChat((state) => state.agents)
  const [allowed, setAllowed] = useState<ReadonlySet<string>>(new Set())
  useEffect(() => {
    let alive = true
    dataApi.baseAccess(baseId).then(
      (sharing) => {
        const ids = sharing.agents.filter(({ level }) => level).map(({ id }) => id)
        if (alive) setAllowed(new Set(ids))
      },
      () => {},
    )
    return () => {
      alive = false
    }
  }, [baseId])
  return useMemo(
    () => ({
      channels: conversations
        .filter(({ kind, record }) => kind === 'channel' && !record)
        .map(({ id, title }) => ({ value: id, label: title })),
      bots: agents
        .filter(({ id }) => allowed.has(id))
        .map(({ id, name }) => ({ value: id, label: name })),
    }),
    [conversations, agents, allowed],
  )
}
