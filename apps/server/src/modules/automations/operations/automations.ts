import {
  Automation,
  AutomationRun,
  Id,
  MAX_AUTOMATIONS,
  NewAutomation,
  OK,
  Ok,
} from '@simple/contracts'
import { dataAutomationRuns, dataAutomations, uuidv7 } from '@simple/db'
import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation, type OperationContext } from '../../../kernel/operation'
import { EVENTS_CHANNEL } from '../../../platform/outbox'
import { loadTable } from '../../tables'
import {
  type AutomationRow,
  findAutomations,
  findRuns,
  getAutomation,
  toAutomations,
  webhookIds,
} from '../automations.repo'
import { dropWebhooks, readActions, readFilter, readTrigger } from '../prepare'
import { nextRun } from '../schedule'

const path = '/v1/tables/:tableId/automations'

const openTable = (ctx: OperationContext, id: string) =>
  loadTable(ctx.tx, ctx.principal, id, { need: 'build' })

async function open(ctx: OperationContext, id: string) {
  const automation = await getAutomation(ctx.tx, id, { lock: true })
  return { automation, table: await openTable(ctx, automation.tableId) }
}

const seen = ({ principal }: OperationContext) => ({
  fullUrls: principal.permissions.has('webhooks.manage'),
})

async function show(ctx: OperationContext, row: unknown) {
  const [automation] = await toAutomations(ctx.tx, [row as AutomationRow], seen(ctx))
  if (!automation) throw new Error('Không đọc được tự động hóa')
  return automation
}

export const listAutomations = defineOperation({
  name: 'automations.list',
  summary: 'Các tự động hóa của một bảng, kèm lần chạy gần nhất',
  kind: 'query',
  input: z.object({ tableId: Id }),
  output: z.object({ items: z.array(Automation) }),
  permission: 'data.build',
  http: { method: 'GET', path },
  mcp: { expose: true },
  handler: async (ctx, { tableId }) => {
    await openTable(ctx, tableId)
    return { items: await toAutomations(ctx.tx, await findAutomations(ctx.tx, tableId), seen(ctx)) }
  },
})

export const createAutomation = defineOperation({
  name: 'automations.create',
  summary:
    'Khi có dòng mới, dòng được sửa hoặc tới ngày thì nhắn vào nhóm, giao việc cho bot hoặc gọi ' +
    'webhook. Chạy bằng quyền của người tạo',
  kind: 'mutation',
  input: NewAutomation.extend({ tableId: Id }),
  output: Automation,
  permission: 'data.build',
  http: { method: 'POST', path },
  mcp: { expose: true },
  handler: async (ctx, { tableId, name, filter, ...input }) => {
    const table = await openTable(ctx, tableId)
    if ((await findAutomations(ctx.tx, tableId)).length >= MAX_AUTOMATIONS) {
      throw new AppError('bad_request', `Mỗi bảng có nhiều nhất ${MAX_AUTOMATIONS} tự động hóa`)
    }
    const trigger = readTrigger(table, input.trigger)
    const [row] = await ctx.tx
      .insert(dataAutomations)
      .values({
        tableId,
        name,
        trigger,
        filter: await readFilter(ctx, table, filter),
        actions: await readActions(ctx, table, { name, actions: input.actions }),
        ownerId: ctx.userId,
        nextAt: nextRun(trigger),
      })
      .returning()
    return show(ctx, row)
  },
})

export const updateAutomation = defineOperation({
  name: 'automations.update',
  summary: 'Bật, tắt hoặc sửa. Sửa nội dung thì từ đó chạy bằng quyền của người vừa sửa',
  kind: 'mutation',
  input: NewAutomation.partial().extend({
    id: Id,
    filter: NewAutomation.shape.filter.unwrap().optional(),
    enabled: z.boolean().optional(),
  }),
  output: Automation,
  permission: 'data.build',
  http: { method: 'PATCH', path: '/v1/automations/:id' },
  mcp: { expose: true },
  handler: async (ctx, { id, enabled, ...input }) => {
    const { automation, table } = await open(ctx, id)
    const edited = Object.values(input).some((value) => value !== undefined)
    const name = input.name ?? automation.name
    const [before] = await toAutomations(ctx.tx, [automation], { fullUrls: true })
    const trigger = input.trigger ? readTrigger(table, input.trigger) : automation.trigger
    const [row] = await ctx.tx
      .update(dataAutomations)
      .set({
        enabled: enabled ?? automation.enabled,
        // Bật lại sau khi tắt lâu thì đợi tới giờ kế tiếp, không chạy bù.
        nextAt: nextRun(trigger),
        ...(edited && {
          name,
          trigger,
          filter: input.filter ? await readFilter(ctx, table, input.filter) : automation.filter,
          // Kiểm tra lại cả việc cũ, vì từ giờ nó chạy bằng quyền của người khác.
          actions: await readActions(
            ctx,
            table,
            { name, actions: input.actions ?? before?.actions ?? [] },
            automation.actions,
          ),
          ownerId: ctx.userId,
        }),
      })
      .where(eq(dataAutomations.id, id))
      .returning()
    return show(ctx, row)
  },
})

export const deleteAutomation = defineOperation({
  name: 'automations.delete',
  summary: 'Xóa một tự động hóa cùng nhật ký chạy của nó',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'data.build',
  http: { method: 'DELETE', path: '/v1/automations/:id' },
  mcp: { expose: true },
  handler: async (ctx, { id }) => {
    const { automation } = await open(ctx, id)
    await ctx.tx.delete(dataAutomations).where(eq(dataAutomations.id, id))
    await dropWebhooks(ctx, webhookIds(automation.actions))
    return OK
  },
})

export const listAutomationRuns = defineOperation({
  name: 'automations.runs',
  summary: 'Nhật ký chạy trong 30 ngày, mới nhất trước',
  kind: 'query',
  input: z.object({
    id: Id,
    before: Id.optional().describe('Mã lượt chạy cuối của trang trước'),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
  output: z.object({ items: z.array(AutomationRun) }),
  permission: 'data.build',
  http: { method: 'GET', path: '/v1/automations/:id/runs' },
  mcp: { expose: true },
  handler: async (ctx, query) => {
    const { tableId } = await getAutomation(ctx.tx, query.id)
    await openTable(ctx, tableId)
    return { items: await findRuns(ctx.tx, query) }
  },
})

export const testAutomation = defineOperation({
  name: 'automations.test',
  summary: 'Chạy thật ngay một lần với dòng mới nhất khớp bộ lọc, kể cả khi đang tắt',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'data.build',
  http: { method: 'POST', path: '/v1/automations/:id/test' },
  mcp: { expose: true },
  handler: async (ctx, { id }) => {
    await open(ctx, id)
    await ctx.tx
      .insert(dataAutomationRuns)
      .values({ automationId: id, cause: uuidv7(), test: true })
    await ctx.tx.execute(sql`select pg_notify(${EVENTS_CHANNEL}, '')`)
    return OK
  },
})
