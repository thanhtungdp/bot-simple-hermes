import { BOT_COLORS } from '@simple/brand'
import { api } from '@simple/chat-core'
import type { BotDraft } from '@simple/contracts'
import { toast } from '@simple/ui-web'
import { useState } from 'react'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import type { BotLook } from '../settings/bot-look-fields'

export interface NewBot extends BotLook {
  id: number
  instructions: string
  state: 'ready' | 'making' | 'done' | 'failed'
  error?: unknown
}

const SHAPES = ['round', 'square', 'hex'] as const
let nextId = 0

/** Mỗi bot một màu và một dáng khác nhau, để nhìn là phân biệt được. */
const dress = (draft: BotDraft, index: number): NewBot => ({
  ...draft,
  id: nextId++,
  color: BOT_COLORS[index % BOT_COLORS.length] ?? BOT_COLORS[0],
  shape: SHAPES[index % SHAPES.length] ?? 'round',
  state: 'ready',
})

const EMPTY: BotDraft = { name: '', role: '', instructions: '' }

/** Danh sách bot sắp tạo. Tạo lần lượt từng bot, bot nào lỗi thì bấm tạo lại đúng bot đó. */
export function useMakeBots(serverId: string, existing: number) {
  const { t } = useLocale()
  const engine = useEngine()
  const [bots, setBots] = useState<NewBot[]>([])
  const change = (id: number, next: Partial<NewBot>) =>
    setBots((now) => now.map((bot) => (bot.id === id ? { ...bot, ...next } : bot)))

  const make = async () => {
    const waiting = bots.filter(({ state }) => state !== 'done')
    let made = 0
    for (const { id, name, role, color, shape, instructions } of waiting) {
      change(id, { state: 'making', error: undefined })
      try {
        const look = { name: name.trim(), role: role.trim(), color, shape }
        const newProfile = { instructions: instructions.trim() }
        await api.createAgent({ serverId, profile: null, ...look, newProfile })
        change(id, { state: 'done' })
        made++
      } catch (error) {
        change(id, { state: 'failed', error })
      }
    }
    if (made === 0) return
    await engine.refreshConversations()
    toast(t('make.done', { count: made }))
  }

  return {
    bots,
    change,
    make,
    fill: (drafts: BotDraft[]) =>
      setBots(drafts.map((draft, index) => dress(draft, existing + index))),
    add: () => setBots((now) => [...now, dress(EMPTY, existing + now.length)]),
    remove: (id: number) => setBots((now) => now.filter((bot) => bot.id !== id)),
  }
}
