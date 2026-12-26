import {
  Id,
  MAX_WIDGETS,
  NewWidget,
  OK,
  Ok,
  PeriodInput,
  Widget,
  WidgetChange,
  WidgetData,
} from '@simple/contracts'
import { dataWidgets } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError, notFound } from '../../../kernel/errors'
import { defineOperation, type OperationContext } from '../../../kernel/operation'
import { announce, requireBase } from '../../tables'
import { buildDashboard } from '../build'
import { findWidgets, getWidget, insertWidgets, placeWidgets, saveWidget } from '../dashboards.repo'
import { figuresOf } from '../figures'
import { assertAlive, openSource, readWidget, seenWidgets } from '../prepare'

const path = '/v1/bases/:baseId/widgets'
const Many = z.object({ items: z.array(Widget) })

const openBase = (ctx: OperationContext, id: string) =>
  requireBase(ctx.tx, ctx.principal, id, 'build')

/** Người không xem được bộ dữ liệu thì không biết là có ô này. */
async function openWidget(ctx: OperationContext, id: string, need: 'read' | 'build' = 'build') {
  const widget = await getWidget(ctx.tx, id)
  await requireBase(ctx.tx, ctx.principal, widget.baseId, need).catch((error) => {
    throw error instanceof AppError && error.code === 'not_found' ? notFound('ô tổng quan') : error
  })
  return widget
}

const changed = (ctx: OperationContext, baseId: string) => announce(ctx, { baseId }, 'updated')

export const listWidgets = defineOperation({
  name: 'widgets.list',
  summary: 'Các ô trên trang tổng quan của một bộ dữ liệu, theo thứ tự hiện',
  kind: 'query',
  input: z.object({ baseId: Id }),
  output: Many,
  permission: 'data.read',
  http: { method: 'GET', path },
  mcp: { expose: true },
  handler: async (ctx, { baseId }) => {
    const base = await requireBase(ctx.tx, ctx.principal, baseId, 'read')
    const items = await findWidgets(ctx.tx, baseId)
    return { items: base.narrowed ? await seenWidgets(ctx, items) : items }
  },
})

export const suggestDashboard = defineOperation({
  name: 'widgets.suggest',
  summary:
    'Tự dựng trang tổng quan theo các bảng đang có: doanh số, công nợ, tồn kho, việc quá hạn. ' +
    'Trang đã có ô thì để nguyên',
  kind: 'mutation',
  input: z.object({ baseId: Id, locale: z.enum(['vi', 'en']).default('vi') }),
  output: Many,
  permission: 'data.build',
  http: { method: 'POST', path: `${path}/suggest` },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { baseId, locale }) => {
    await openBase(ctx, baseId)
    const items = await buildDashboard(ctx, baseId, locale)
    await changed(ctx, baseId)
    return { items }
  },
})

export const createWidget = defineOperation({
  name: 'widgets.create',
  summary:
    'Thêm một ô vào trang tổng quan: con số, biểu đồ hoặc danh sách. Ai xem được bộ đều thấy',
  kind: 'mutation',
  input: NewWidget.extend({ baseId: Id }),
  output: Widget,
  permission: 'data.build',
  http: { method: 'POST', path },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { baseId, ...input }) => {
    await openBase(ctx, baseId)
    const known = await findWidgets(ctx.tx, baseId)
    if (known.length >= MAX_WIDGETS) {
      throw new AppError('bad_request', `Trang tổng quan có nhiều nhất ${MAX_WIDGETS} ô`)
    }
    const table = await openSource(ctx.tx, ctx.principal, baseId, input.tableId)
    const [widget] = await insertWidgets(ctx.tx, baseId, (known.at(-1)?.position ?? -1) + 1, [
      readWidget(table, input),
    ])
    if (!widget) throw new Error('Không tạo được ô')
    await changed(ctx, baseId)
    return widget
  },
})

const configOf = ({ id: _id, baseId: _baseId, position: _position, ...config }: Widget) => config

export const updateWidget = defineOperation({
  name: 'widgets.update',
  summary: 'Sửa một ô hoặc đổi chỗ của nó',
  kind: 'mutation',
  input: WidgetChange.extend({
    id: Id,
    position: z.number().int().min(0).max(MAX_WIDGETS).optional().describe('Chỗ mới, đếm từ 0'),
  }),
  output: Widget,
  permission: 'data.build',
  http: { method: 'PATCH', path: '/v1/widgets/:id' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { id, position, ...change }) => {
    const widget = await openWidget(ctx, id)
    if (Object.values(change).some((value) => value !== undefined)) {
      const next = NewWidget.parse({ ...configOf(widget), ...change })
      const table = await openSource(ctx.tx, ctx.principal, widget.baseId, next.tableId)
      await saveWidget(ctx.tx, id, readWidget(table, next))
    }
    if (position !== undefined) {
      const others = (await findWidgets(ctx.tx, widget.baseId)).flatMap((item) =>
        item.id === id ? [] : [item.id],
      )
      await placeWidgets(ctx.tx, others.toSpliced(position, 0, id))
    }
    await changed(ctx, widget.baseId)
    return getWidget(ctx.tx, id)
  },
})

export const deleteWidget = defineOperation({
  name: 'widgets.delete',
  summary: 'Bỏ một ô khỏi trang tổng quan. Dữ liệu không bị ảnh hưởng',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'data.build',
  http: { method: 'DELETE', path: '/v1/widgets/:id' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { id }) => {
    const { baseId } = await openWidget(ctx, id)
    await ctx.tx.delete(dataWidgets).where(eq(dataWidgets.id, id))
    await changed(ctx, baseId)
    return OK
  },
})

export const widgetData = defineOperation({
  name: 'widgets.data',
  summary: 'Số liệu của một ô trong kỳ đang xem, kèm con số của kỳ trước để so',
  kind: 'query',
  input: PeriodInput.extend({ id: Id }),
  output: WidgetData,
  permission: 'data.read',
  http: { method: 'POST', path: '/v1/widgets/:id/data' },
  mcp: { expose: true },
  handler: async (ctx, { id, ...when }) => {
    const widget = await openWidget(ctx, id, 'read')
    const table = await openSource(ctx.tx, ctx.principal, widget.baseId, widget.tableId)
    assertAlive(table, widget)
    return figuresOf(ctx.tx, ctx.principal, table, widget, when)
  },
})

export const previewWidget = defineOperation({
  name: 'widgets.preview',
  summary: 'Tính thử một ô chưa lưu',
  kind: 'query',
  input: PeriodInput.extend({ baseId: Id, widget: NewWidget }),
  output: WidgetData,
  permission: 'data.read',
  http: { method: 'POST', path: `${path}/preview` },
  mcp: { expose: true },
  handler: async (ctx, { baseId, widget, ...when }) => {
    const table = await openSource(ctx.tx, ctx.principal, baseId, widget.tableId)
    return figuresOf(ctx.tx, ctx.principal, table, readWidget(table, widget), when)
  },
})
