import type { AgentEndpoint, RunUsage } from '@simple/agent-core'
import { z } from 'zod'
import { callSignedIn, profileQuery, readJson } from './session'

const TIMEOUT_MS = 5_000

const amount = z
  .number()
  .nullish()
  .transform((value) => value ?? 0)

/** Hermes tách phần đọc lại từ bộ nhớ đệm ra khỏi `input_tokens`. */
const SessionRow = z.looseObject({
  model: z.string().nullish(),
  input_tokens: amount,
  output_tokens: amount,
  cache_read_tokens: amount,
  cache_write_tokens: amount,
  estimated_cost_usd: z.number().nullish(),
  actual_cost_usd: z.number().nullish(),
})

/** Số đếm cộng dồn của cả phiên, ghi lại ngay trước khi giao việc để biết riêng lượt này dùng bao nhiêu. */
export const Counted = z.object({
  input: z.number(),
  cached: z.number(),
  output: z.number(),
  cost: z.number(),
})
export type Counted = z.infer<typeof Counted>

const NOTHING: Counted = { input: 0, cached: 0, output: 0, cost: 0 }

async function readSession(endpoint: AgentEndpoint, session: string) {
  const path = `/api/sessions/${encodeURIComponent(session)}${profileQuery(endpoint)}`
  const response = await callSignedIn(endpoint, path, 'GET', undefined, TIMEOUT_MS)
  if (response.status === 404) {
    await response.body?.cancel()
    return undefined
  }
  const row = await readJson(response, SessionRow)
  const cost = row.actual_cost_usd ?? row.estimated_cost_usd ?? null
  const counted: Counted = {
    input: row.input_tokens + row.cache_read_tokens + row.cache_write_tokens,
    cached: row.cache_read_tokens,
    output: row.output_tokens,
    cost: cost ?? 0,
  }
  return { model: row.model ?? null, priced: cost !== null, counted }
}

/** Không đọc được thì bỏ qua, vì thống kê không được làm hỏng việc giao cho bot. */
export async function countBefore(endpoint: AgentEndpoint, session: string) {
  try {
    return (await readSession(endpoint, session))?.counted ?? NOTHING
  } catch {
    return undefined
  }
}

export async function usageSince(
  endpoint: AgentEndpoint,
  session: string,
  before: Counted | undefined,
): Promise<RunUsage | null> {
  const now = before && (await readSession(endpoint, session))
  if (!now) return null
  // Hermes rút gọn cuộc trò chuyện dài thành phiên mới thì số đếm bắt đầu lại từ 0.
  const base = now.counted.input < before.input ? NOTHING : before
  const spent = (key: keyof Counted) => Math.max(0, now.counted[key] - base[key])
  return {
    model: now.model,
    inputTokens: spent('input'),
    cachedTokens: spent('cached'),
    outputTokens: spent('output'),
    costUsd: now.priced ? spent('cost') : null,
  }
}
