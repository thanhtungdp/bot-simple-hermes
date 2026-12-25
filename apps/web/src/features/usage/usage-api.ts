import { request } from '@simple/chat-core'
import type { BotModels, BotUsage, UsageDetail } from '@simple/contracts'

/** Hermes có thể phải hỏi lại từng nhà cung cấp. */
const SLOW_MS = 70_000

const period = (days: number) => {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
  return new URLSearchParams({ days: String(days), timeZone })
}

export const usageApi = {
  bots: (days: number) => request<{ items: BotUsage[] }>('GET', `/v1/agent-usage?${period(days)}`),
  bot: (id: string, days: number) =>
    request<UsageDetail>('GET', `/v1/agents/${id}/usage?${period(days)}`),
  models: (id: string, refresh: boolean) =>
    request<BotModels>('GET', `/v1/agents/${id}/model?refresh=${refresh}`, undefined, SLOW_MS),
  setModel: (id: string, choice: { provider: string; model: string; confirmed: boolean }) =>
    request('PATCH', `/v1/agents/${id}/model`, choice, SLOW_MS),
}
