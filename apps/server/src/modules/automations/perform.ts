import type { AutomationAction, Condition, TableRecord } from '@simple/contracts'
import { agents } from '@simple/db'
import { eq } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import { assertMember } from '../../platform/membership'
import { appendMessage, mentionPeople, postMessage } from '../chat'
import { openRoom } from '../comments'
import { matchingRecords } from '../records'
import { type LoadedTable, withheldFields } from '../tables'
import { queueDelivery } from '../webhooks'
import type { AutomationRow, StoredAction } from './automations.repo'
import { targetDay } from './schedule'
import { digest, fillTemplate } from './template'

/** Dòng gửi kèm webhook. Bot chỉ nhận việc ở ít dòng hơn nhiều, để một lần sửa không gọi trăm lượt. */
const MAX_RECORDS = 100
const MAX_BOT_RECORDS = 10

interface Matched {
  automation: AutomationRow
  table: LoadedTable
  items: TableRecord[]
  count: number
  /** Cột gắn nhãn Mật, không viết vào tin. */
  secrets: ReadonlySet<string>
}

type Of<T extends AutomationAction['type']> = Extract<AutomationAction, { type: T }>

async function sendMessage(ctx: OperationContext, action: Of<'message'>, matched: Matched) {
  const { automation, table, items, count, secrets } = matched
  // Người tạo đã rời kênh thì tự động hóa cũng không được nhắn vào đó nữa.
  await assertMember(ctx.tx, action.conversationId, ctx.userId)
  const lines = items.map((item) => fillTemplate(action.text, table.fields, item, secrets))
  const text = digest(lines, count)
  const { message } = await appendMessage(ctx.tx, {
    conversationId: action.conversationId,
    sender: { kind: 'webhook', id: automation.id, name: automation.name },
    text,
    mentions: await mentionPeople(ctx.tx, action.conversationId, text),
  })
  await ctx.emit('message.created', message)
}

async function askBot(
  ctx: OperationContext,
  action: Of<'bot'>,
  { table, items, secrets }: Matched,
) {
  const [agent] = await ctx.tx
    .select({ name: agents.name })
    .from(agents)
    .where(eq(agents.id, action.agentId))
  if (!agent) throw notFound('bot')
  for (const item of items.slice(0, MAX_BOT_RECORDS)) {
    const target = { tableId: table.id, id: item.id }
    const message = await postMessage(ctx, {
      conversationId: await openRoom(ctx.tx, ctx.principal, target),
      text: `@${agent.name} ${fillTemplate(action.text, table.fields, item, secrets)}`,
    })
    if (!message.mentions.some(({ id }) => id === action.agentId)) {
      throw new AppError('forbidden', `${agent.name} không còn xem được bộ ${table.baseName}`)
    }
  }
}

async function callWebhook(
  ctx: OperationContext,
  { webhookId }: Extract<StoredAction, { type: 'webhook' }>,
  { automation, table, items, count }: Matched,
) {
  const withheld = await withheldFields(ctx.tx, table, ['internal', 'secret'])
  const hidden = new Set(table.all.flatMap(({ id, name }) => (withheld.has(id) ? [name] : [])))
  const records = items.map((item) => ({
    ...item,
    fields: Object.fromEntries(Object.entries(item.fields).filter(([name]) => !hidden.has(name))),
  }))
  const eventId = await ctx.emit('automation.triggered', {
    automationId: automation.id,
    name: automation.name,
    baseId: table.baseId,
    tableId: table.id,
    count,
    records,
  })
  await queueDelivery(ctx.tx, { webhookId, eventId, eventType: 'automation.triggered' })
}

/** Dòng nào còn khớp lúc này thì làm. Trả về số dòng khớp. */
export async function perform(
  ctx: OperationContext,
  automation: AutomationRow,
  run: { recordIds: string[] | null; day: string; test: boolean },
): Promise<number> {
  const { trigger, tableId, filter } = automation
  const also: Condition[] =
    trigger.type === 'date' && !run.test
      ? [{ field: trigger.field, op: 'is', value: targetDay(run.day, trigger.days) }]
      : []
  const found = await matchingRecords(ctx.tx, ctx.principal, {
    tableId,
    filter,
    also,
    limit: run.test ? 1 : MAX_RECORDS,
    newestFirst: run.test,
    ...(run.recordIds && { ids: run.recordIds }),
  })
  // Chạy thử lấy một dòng làm mẫu, không báo số dòng còn lại.
  const count = run.test ? found.items.length : found.count
  if (count === 0) return 0
  const secrets = await withheldFields(ctx.tx, found.table, ['secret'])
  const matched = { automation, table: found.table, items: found.items, count, secrets }
  for (const action of automation.actions) {
    if (action.type === 'message') await sendMessage(ctx, action, matched)
    else if (action.type === 'bot') await askBot(ctx, action, matched)
    else await callWebhook(ctx, action, matched)
  }
  return count
}
