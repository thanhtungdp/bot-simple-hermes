import type { Agent, Colleague } from '@simple/contracts'
import { searchKey } from '@simple/i18n'
import { useMemo } from 'react'
import { useChat } from '../../state/chat'
import { useMe } from '../../state/session'

export type Contact = {
  id: string
  name: string
  /** Tên đã bỏ dấu, tính một lần để gõ tìm giữa hàng trăm người vẫn nhẹ. */
  key: string
} & ({ kind: 'agent'; who: Agent } | { kind: 'person'; who: Colleague })

const byKey = (a: Contact, b: Contact) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)

/** Bot đang bật rồi tới đồng nghiệp, mỗi phần xếp theo tên. */
export function useContacts(except?: ReadonlySet<string>) {
  const me = useMe()
  const agents = useChat((state) => state.agents)
  const people = useChat((state) => state.people)
  return useMemo(() => {
    const free = ({ id }: { id: string }) => id !== me.id && !except?.has(id)
    const contact = <T extends { id: string; name: string }>(who: T) => ({
      id: who.id,
      name: who.name,
      key: searchKey(who.name),
      who,
    })
    const bots = agents
      .filter((agent) => agent.enabled && free(agent))
      .map((agent): Contact => ({ kind: 'agent', ...contact(agent) }))
    const persons = Object.values(people)
      .filter(free)
      .map((person): Contact => ({ kind: 'person', ...contact(person) }))
    return { bots: bots.sort(byKey), persons: persons.sort(byKey) }
  }, [agents, people, me.id, except])
}

/** Người và bot đang chọn, theo thứ tự chọn. */
export const idsOf = (picked: readonly Contact[], kind: Contact['kind']) =>
  picked.flatMap((item) => (item.kind === kind ? item.id : []))
