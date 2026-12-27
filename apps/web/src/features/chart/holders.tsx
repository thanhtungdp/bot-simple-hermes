import { BotFace, cx, Icon } from '@simple/ui-web'
import { useCallback, useMemo } from 'react'
import { useStore } from 'zustand'
import { useChat } from '../../app/chat-provider'
import { useMe } from '../../app/session'
import { PersonFace } from '../people/person-face'
import { useChartModel } from './chart-context'

export interface Holder {
  id: string
  name: string
  /** Chức danh trong hồ sơ, nếu có. */
  title?: string
  kind: 'person' | 'bot'
}

/** Mọi người và bot xếp được vào ghế. */
export function useDirectory(): Holder[] {
  const people = useChat((state) => state.people)
  const agents = useChat((state) => state.agents)
  const { id, name, title } = useMe()
  return useMemo(() => {
    const everyone = new Map<string, Omit<Holder, 'kind'>>([
      [id, { id, name, title }],
      ...Object.entries(people),
    ])
    const persons = [...everyone.values()].map(
      (one): Holder => ({ id: one.id, name: one.name, title: one.title, kind: 'person' }),
    )
    const bots = agents.map((bot): Holder => ({ id: bot.id, name: bot.name, kind: 'bot' }))
    return [...persons.sort((a, b) => a.name.localeCompare(b.name)), ...bots]
  }, [people, agents, id, name, title])
}

/** Tìm theo mã. Người xem có thể không thấy một bot trong danh bạ, khi đó dùng tên máy chủ gửi kèm. */
export function useHolderOf(): (id: string | null) => Holder | undefined {
  const directory = useDirectory()
  const known = useStore(useChartModel().model.store, (state) => state.chart?.holders)
  const all = useMemo(
    () => new Map([...(known ?? []), ...directory].map((holder) => [holder.id, holder])),
    [known, directory],
  )
  return useCallback((id) => (id ? all.get(id) : undefined), [all])
}

export function HolderFace({ holder, size = 38 }: { holder: Holder | undefined; size?: number }) {
  const bot = useChat((state) =>
    holder?.kind === 'bot' ? state.agents.find(({ id }) => id === holder.id) : undefined,
  )
  if (bot) return <BotFace color={bot.color} shape={bot.shape} avatar={bot.avatar} size={size} />
  if (holder?.kind === 'person') {
    return <PersonFace id={holder.id} name={holder.name} size={size} />
  }
  return (
    <span
      style={{ width: size, height: size }}
      className={cx(
        'grid shrink-0 place-items-center rounded-full text-muted',
        !holder && 'border-[1.5px] border-dashed border-field-line',
      )}
    >
      <Icon name={holder ? 'bolt' : 'user'} size={Math.round(size * 0.5)} />
    </span>
  )
}
