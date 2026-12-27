import type { Agent, Colleague, Me } from '@simple/contracts'

/** Người hoặc bot xếp được vào ghế. */
export interface Holder {
  id: string
  name: string
  kind: 'person' | 'bot'
  /** Chức danh trong hồ sơ, nếu có. */
  title?: string
  avatar?: string | null
  /** Hình khối của bot, khi chưa có ảnh. */
  look?: Pick<Agent, 'color' | 'shape'>
}

/** Mọi người và bot xếp được vào ghế. */
export function directoryOf(
  me: Pick<Me, 'id' | 'name' | 'title' | 'avatar'>,
  people: Record<string, Colleague>,
  agents: Agent[],
): Holder[] {
  const everyone = Object.values({ [me.id]: me, ...people })
  const persons = everyone.map(
    ({ id, name, title, avatar }): Holder => ({ id, name, title, avatar, kind: 'person' }),
  )
  const bots = agents.map(
    ({ id, name, avatar, color, shape }): Holder => ({
      id,
      name,
      avatar,
      kind: 'bot',
      look: { color, shape },
    }),
  )
  return [...persons.sort((a, b) => a.name.localeCompare(b.name)), ...bots]
}

/** Tìm theo mã. Người xem có thể không thấy một bot trong danh bạ, khi đó dùng tên máy chủ gửi kèm. */
export function holderFinder(directory: Holder[], known: Holder[] = []) {
  const all = new Map([...known, ...directory].map((holder) => [holder.id, holder]))
  return (id: string | null) => (id ? all.get(id) : undefined)
}
export type HolderOf = ReturnType<typeof holderFinder>

/** Những người và bot chưa ngồi ghế nào. */
export function unseated(directory: Holder[], seats: { holderId: string | null }[]) {
  const seated = new Set(seats.map(({ holderId }) => holderId))
  return directory.filter(({ id }) => !seated.has(id))
}
