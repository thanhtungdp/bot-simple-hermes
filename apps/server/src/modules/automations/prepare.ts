import type { Automation, AutomationAction, AutomationTrigger, Filter } from '@simple/contracts'
import { kindOf } from '@simple/contracts'
import { conversations } from '@simple/db'
import { eq } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import { usableAgents } from '../../platform/agent-access'
import { assertMember } from '../../platform/membership'
import { agentsOfTable } from '../chat'
import { matchingRecords } from '../records'
import { findField, type LoadedTable } from '../tables'
import { insertWebhook, newSigningSecret, removeWebhook, WebhookUrl } from '../webhooks'
import { maskUrl, type StoredAction, urlsOf, webhookIds } from './automations.repo'

/** Lưu theo mã cột, để đổi tên cột không làm hỏng tự động hóa. */
export function readTrigger(table: LoadedTable, trigger: AutomationTrigger): AutomationTrigger {
  if (trigger.type === 'created' || trigger.field === null) return trigger
  const field = findField(table.fields, trigger.field)
  if (trigger.type === 'date' && kindOf(field) !== 'date') {
    throw new AppError('bad_request', `Cột ${field.name} không phải cột ngày`)
  }
  if (trigger.type === 'updated' && (field.type === 'formula' || field.type === 'auto')) {
    throw new AppError('bad_request', `Cột ${field.name} do máy tự điền nên không theo dõi được`)
  }
  return { ...trigger, field: field.id }
}

/** Chạy thử bộ lọc một lần, để điều kiện sai được báo ngay lúc lưu. */
export async function readFilter(ctx: OperationContext, table: LoadedTable, filter: Filter) {
  const conditions = filter.conditions.map((item) => ({
    ...item,
    field: findField(table.fields, item.field).id,
  }))
  const ready = { ...filter, conditions }
  await matchingRecords(ctx.tx, ctx.principal, {
    tableId: table.id,
    filter: ready,
    ids: [],
    limit: 1,
  })
  return ready
}

async function assertAction(ctx: OperationContext, table: LoadedTable, action: AutomationAction) {
  if (action.type === 'message') {
    await assertMember(ctx.tx, action.conversationId, ctx.userId)
    const [room] = await ctx.tx
      .select({ recordId: conversations.recordId })
      .from(conversations)
      .where(eq(conversations.id, action.conversationId))
    if (!room || room.recordId) throw notFound('cuộc trò chuyện')
  }
  if (action.type === 'bot') {
    const usable = await usableAgents(ctx.tx, ctx.userId)
    if (!usable.some(({ id }) => id === action.agentId)) throw notFound('bot')
    const here = await agentsOfTable(ctx.tx, { baseId: table.baseId, tableId: table.id })
    if (!here.some(({ id }) => id === action.agentId)) {
      throw new AppError('bad_request', `Bot chưa được xem bảng ${table.name}`)
    }
  }
}

/** Mỗi địa chỉ là một webhook riêng, nên có khóa ký, lịch gửi lại và nhật ký như mọi webhook. */
async function openWebhook(ctx: OperationContext, name: string, url: string) {
  // Bot cầm khóa API của người vẫn không tự đặt được nơi gửi dữ liệu ra ngoài.
  if (ctx.principal.kind !== 'user' || !ctx.principal.permissions.has('webhooks.manage')) {
    throw new AppError('forbidden', 'Chỉ quản trị đặt được địa chỉ webhook, và phải đặt trên web')
  }
  const webhook = await insertWebhook(ctx.tx, {
    name,
    url: WebhookUrl.parse(url),
    events: [],
    secret: ctx.services.secrets.seal(newSigningSecret()),
    createdBy: ctx.userId,
  })
  return webhook.id
}

export async function dropWebhooks(ctx: OperationContext, ids: readonly string[]) {
  const alive = await urlsOf(ctx.tx, ids)
  for (const id of alive.keys()) await removeWebhook(ctx.tx, id)
}

/** Kiểm tra từng việc bằng quyền của người lưu. Địa chỉ webhook không đổi thì giữ webhook cũ. */
export async function readActions(
  ctx: OperationContext,
  table: LoadedTable,
  { name, actions }: Pick<Automation, 'name' | 'actions'>,
  saved: readonly StoredAction[] = [],
): Promise<StoredAction[]> {
  const old = await urlsOf(ctx.tx, webhookIds(saved))
  const ready: StoredAction[] = []
  for (const action of actions) {
    await assertAction(ctx, table, action)
    if (action.type !== 'webhook') {
      ready.push(action)
      continue
    }
    const same = [...old].find(([, url]) => action.url === url || action.url === maskUrl(url))?.[0]
    if (same) old.delete(same)
    ready.push({
      type: 'webhook',
      webhookId: same ?? (await openWebhook(ctx, `⚡ ${name}`.slice(0, 80), action.url)),
    })
  }
  await dropWebhooks(ctx, [...old.keys()])
  return ready
}
