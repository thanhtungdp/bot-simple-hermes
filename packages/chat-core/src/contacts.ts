import type { Agent, Colleague } from '@simple/contracts'
import { searchKey } from '@simple/i18n'

/** Một bot hay một người có thể nhắn riêng hoặc đưa vào nhóm. */
export type Contact = {
  id: string
  name: string
  /** Tên đã bỏ dấu, tính một lần để gõ tìm giữa hàng trăm người vẫn nhẹ. */
  key: string
} & ({ kind: 'agent'; who: Agent } | { kind: 'person'; who: Colleague })

const byKey = (a: Contact, b: Contact) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)

/** Bot đang bật rồi tới đồng nghiệp, mỗi phần xếp theo tên. */
export function contactsOf(
  agents: readonly Agent[],
  people: Readonly<Record<string, Colleague>>,
  except: ReadonlySet<string>,
) {
  const free = ({ id }: { id: string }) => !except.has(id)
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
}

/** Người và bot đang chọn, theo thứ tự chọn. */
export const idsOf = (picked: readonly Contact[], kind: Contact['kind']) =>
  picked.flatMap((item) => (item.kind === kind ? item.id : []))

/** Bấm lần đầu là chọn, bấm lần nữa là bỏ. */
export const toggledContact = (item: Contact) => (picked: readonly Contact[]) =>
  picked.some(({ id }) => id === item.id)
    ? picked.filter(({ id }) => id !== item.id)
    : [...picked, item]
