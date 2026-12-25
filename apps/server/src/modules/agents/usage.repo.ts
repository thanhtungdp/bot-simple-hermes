import type { RunUsage } from '@simple/agent-core'
import type { BotUsage, UsageDetail } from '@simple/contracts'
import { agentRuns, type Db, type Tx, users } from '@simple/db'
import { and, type Column, count, desc, eq, gte, isNull, sql } from 'drizzle-orm'

const MAX_PEOPLE = 50

interface Period {
  days: number
  timeZone: string
}

const add = (column: Column, amount: number) => sql`coalesce(${column}, 0) + ${amount}`

/** Chạy lại một lượt thì cộng thêm, vì cả hai lần đều tốn token. */
export async function saveUsage(db: Db, runId: string, usage: RunUsage) {
  await db
    .update(agentRuns)
    .set({
      model: usage.model,
      inputTokens: add(agentRuns.inputTokens, usage.inputTokens),
      cachedTokens: add(agentRuns.cachedTokens, usage.cachedTokens),
      outputTokens: add(agentRuns.outputTokens, usage.outputTokens),
      ...(usage.costUsd !== null && { costUsd: add(agentRuns.costUsd, usage.costUsd) }),
    })
    .where(eq(agentRuns.id, runId))
}

const sum = (column: Column) => sql<number>`coalesce(sum(${column}), 0)`.mapWith(Number)

const totals = {
  runs: count(),
  failed: sql<number>`count(*) filter (where ${agentRuns.status} = 'failed')`.mapWith(Number),
  inputTokens: sum(agentRuns.inputTokens),
  cachedTokens: sum(agentRuns.cachedTokens),
  outputTokens: sum(agentRuns.outputTokens),
  costUsd: sum(agentRuns.costUsd),
  counted: count(agentRuns.inputTokens),
  averageSeconds: sql<number | null>`(avg(extract(epoch from
    ${agentRuns.finishedAt} - ${agentRuns.startedAt}))
    filter (where ${agentRuns.status} = 'completed'))::float8`,
}
const NOTHING = {
  runs: 0,
  failed: 0,
  inputTokens: 0,
  cachedTokens: 0,
  outputTokens: 0,
  costUsd: 0,
  counted: 0,
  averageSeconds: null,
}

const today = ({ timeZone }: Period) => sql`(now() at time zone ${timeZone})::date`

/** Tin chen vào việc đang làm không phải một lượt riêng. */
const within = (period: Period) =>
  and(
    isNull(agentRuns.mergedInto),
    gte(
      agentRuns.createdAt,
      sql`(${today(period)} - ${period.days - 1}::int)::timestamp at time zone ${period.timeZone}`,
    ),
  )

export const usageOfBots = (tx: Tx, period: Period): Promise<BotUsage[]> =>
  tx
    .select({ agentId: agentRuns.agentId, ...totals })
    .from(agentRuns)
    .where(within(period))
    .groupBy(agentRuns.agentId)
    .orderBy(desc(count()))

export async function usageOfBot(tx: Tx, agentId: string, period: Period): Promise<UsageDetail> {
  const mine = and(eq(agentRuns.agentId, agentId), within(period))
  const [total = NOTHING] = await tx.select(totals).from(agentRuns).where(mine)
  const day = sql<string>`(${agentRuns.createdAt} at time zone ${period.timeZone})::date::text`
  const active = await tx
    .select({ day: day.as('day'), ...totals })
    .from(agentRuns)
    .where(mine)
    .groupBy(sql`day`)
  const people = await tx
    .select({ userId: agentRuns.requestedBy, name: users.name, ...totals })
    .from(agentRuns)
    .leftJoin(users, eq(users.id, agentRuns.requestedBy))
    .where(mine)
    .groupBy(agentRuns.requestedBy, users.name)
    .orderBy(desc(count()))
    .limit(MAX_PEOPLE)
  const models = await tx
    .select({ model: agentRuns.model, ...totals })
    .from(agentRuns)
    .where(mine)
    .groupBy(agentRuns.model)
    .orderBy(desc(count()))
  const { rows } = await tx.execute<{ day: string }>(
    sql`select (${today(period)} - n)::text as day from generate_series(${period.days - 1}::int, 0, -1) as n`,
  )
  const byDay = new Map(active.map((row) => [row.day, row]))
  const days = rows.map(({ day }) => ({ ...NOTHING, ...byDay.get(day), day }))
  return { total, days, people, models }
}
