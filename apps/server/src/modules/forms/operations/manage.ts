import { Form, FormChange, Id, MAX_FORMS, NewForm, OK, Ok } from '@simple/contracts'
import { dataForms } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError, notFound } from '../../../kernel/errors'
import { defineOperation, type OperationContext } from '../../../kernel/operation'
import { announce, loadTable } from '../../tables'
import { findForms, getForm, insertForm, saveForm, toForm } from '../forms.repo'
import { readForm } from '../questions'

const path = '/v1/tables/:tableId/forms'
const shown = (ctx: OperationContext, row: Parameters<typeof toForm>[0]) =>
  toForm(row, ctx.services.config.PUBLIC_URL)

const openTable = (ctx: OperationContext, id: string) =>
  loadTable(ctx.tx, ctx.principal, id, { need: 'build' })

/** Người không xem được bảng thì không biết là có biểu mẫu này. */
async function openForm(ctx: OperationContext, id: string) {
  const form = await getForm(ctx.tx, id)
  const table = await openTable(ctx, form.tableId).catch((error) => {
    throw error instanceof AppError && error.code === 'not_found' ? notFound('biểu mẫu') : error
  })
  return { form, table }
}

export const listForms = defineOperation({
  name: 'forms.list',
  summary: 'Các biểu mẫu công khai của một bảng, kèm đường dẫn để gửi cho người điền',
  kind: 'query',
  input: z.object({ tableId: Id }),
  output: z.object({ items: z.array(Form) }),
  permission: 'data.build',
  http: { method: 'GET', path },
  mcp: { expose: true },
  handler: async (ctx, { tableId }) => {
    await openTable(ctx, tableId)
    return { items: (await findForms(ctx.tx, tableId)).map((row) => shown(ctx, row)) }
  },
})

export const createForm = defineOperation({
  name: 'forms.create',
  summary:
    'Tạo biểu mẫu công khai. Ai có đường dẫn đều điền được mà không cần đăng nhập, mỗi lần gửi ' +
    'thành một dòng mới trong bảng',
  kind: 'mutation',
  input: NewForm.extend({ tableId: Id }),
  output: Form,
  permission: 'data.build',
  http: { method: 'POST', path },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { tableId, ...input }) => {
    const table = await openTable(ctx, tableId)
    if ((await findForms(ctx.tx, tableId)).length >= MAX_FORMS) {
      throw new AppError('bad_request', `Mỗi bảng có nhiều nhất ${MAX_FORMS} biểu mẫu`)
    }
    const config = readForm(table, input)
    const row = await insertForm(ctx.tx, { tableId, config, createdBy: ctx.userId })
    await announce(ctx, { baseId: table.baseId, tableId }, 'updated')
    return shown(ctx, row)
  },
})

export const updateForm = defineOperation({
  name: 'forms.update',
  summary: 'Sửa biểu mẫu, hoặc đóng và mở lại nó. Đường dẫn giữ nguyên',
  kind: 'mutation',
  input: FormChange.extend({ id: Id }),
  output: Form,
  permission: 'data.build',
  http: { method: 'PATCH', path: '/v1/forms/:id' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { id, enabled, ...change }) => {
    const { form, table } = await openForm(ctx, id)
    const given = Object.fromEntries(
      Object.entries(change).filter(([, value]) => value !== undefined),
    )
    const edited = Object.keys(given).length > 0
    await saveForm(ctx.tx, id, {
      config: edited ? readForm(table, NewForm.parse({ ...form.config, ...given })) : form.config,
      enabled: enabled ?? form.enabled,
    })
    await announce(ctx, { baseId: table.baseId, tableId: table.id }, 'updated')
    return shown(ctx, await getForm(ctx.tx, id))
  },
})

export const deleteForm = defineOperation({
  name: 'forms.delete',
  summary: 'Xóa biểu mẫu, đường dẫn hết dùng được ngay. Các dòng đã gửi vẫn còn',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'data.build',
  http: { method: 'DELETE', path: '/v1/forms/:id' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { id }) => {
    const { table } = await openForm(ctx, id)
    await ctx.tx.delete(dataForms).where(eq(dataForms.id, id))
    await announce(ctx, { baseId: table.baseId, tableId: table.id }, 'updated')
    return OK
  },
})
