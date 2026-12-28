import { AutoNumber, Field, FieldKind, Id, NewChoice, NewField, OK, Ok } from '@simple/contracts'
import { dataFields, type FieldOptions } from '@simple/db'
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { AppError, notFound } from '../../../kernel/errors'
import { defineOperation, type OperationContext } from '../../../kernel/operation'
import { announce } from '../announce'
import { SEARCHED, type StoredField } from '../columns'
import { convertField } from '../convert'
import { describeFormulas } from '../formula/load'
import { readFormula } from '../formula/save'
import { assertNotRuling } from '../row-rules'
import { assertSingle } from '../single-link'
import { fitCurrency } from '../store'
import { requestSweep } from '../sweep'
import {
  assertFieldName,
  assertPrimary,
  findFields,
  insertField,
  loadTable,
  makeChoices,
  publicField,
  readFields,
  usualCurrency,
} from '../tables.repo'

const Name = z.string().trim().min(1).max(80)

/** Tìm cột rồi mở bảng chứa nó với khóa riêng, vì cấu trúc bảng sắp đổi. */
async function openField(ctx: OperationContext, id: string) {
  const [row] = await ctx.tx
    .select({ tableId: dataFields.tableId })
    .from(dataFields)
    .where(and(eq(dataFields.id, id), isNull(dataFields.deletedAt)))
  if (!row) throw notFound('cột')
  const table = await loadTable(ctx.tx, ctx.principal, row.tableId, {
    need: 'build',
    lock: 'alter',
  }).catch((error) => {
    throw error instanceof AppError && error.code === 'not_found' ? notFound('cột') : error
  })
  const field = table.fields.find((item) => item.id === id)
  if (!field) throw notFound('cột')
  return { table, field }
}

async function placeField(ctx: OperationContext, fields: StoredField[], id: string, to: number) {
  if (fields[0]?.id === id) throw new AppError('bad_request', 'Cột đầu tiên luôn đứng đầu')
  const order = fields.map((field) => field.id).filter((item) => item !== id)
  order.splice(Math.max(1, to), 0, id)
  for (const [position, fieldId] of order.entries()) {
    await ctx.tx.update(dataFields).set({ position }).where(eq(dataFields.id, fieldId))
  }
}

/** Cột như người dùng thấy, công thức viết bằng tên cột hiện giờ. */
async function show({ tx }: OperationContext, tableId: string, id: string) {
  const fields = await findFields(tx, [tableId])
  await describeFormulas(tx, readFields, { id: tableId, fields })
  const field = fields.find((item) => item.id === id)
  if (!field) throw notFound('cột')
  return publicField(field)
}

export const createField = defineOperation({
  name: 'fields.create',
  summary: 'Thêm cột vào bảng. Bảng triệu dòng cũng xong ngay',
  kind: 'mutation',
  input: NewField.extend({ tableId: Id }),
  output: Field,
  permission: 'data.build',
  http: { method: 'POST', path: '/v1/tables/:tableId/fields' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { tableId, ...field }) => {
    const table = await loadTable(ctx.tx, ctx.principal, tableId, { need: 'build', lock: 'alter' })
    const created = await insertField(ctx.tx, ctx.principal, tableId, field)
    await announce(ctx, { baseId: table.baseId, tableId }, 'updated')
    return show(ctx, tableId, created.id)
  },
})

export const updateField = defineOperation({
  name: 'fields.update',
  summary: 'Đổi tên, kiểu, lựa chọn hoặc vị trí của cột',
  kind: 'mutation',
  input: z.object({
    id: Id,
    name: Name.optional(),
    type: FieldKind.optional(),
    choices: z
      .array(NewChoice)
      .max(200)
      .optional()
      .describe('Thay cho danh sách cũ. Giữ nguyên id của lựa chọn cũ, thiếu id là lựa chọn mới'),
    due: z.boolean().optional(),
    single: NewField.shape.single,
    currency: NewField.shape.currency
      .unwrap()
      .nullable()
      .optional()
      .describe('Đơn vị của cột tiền. Đổi đơn vị không đổi con số. null: công thức tự suy ra lại'),
    auto: AutoNumber.optional(),
    formula: NewField.shape.formula,
    position: z.number().int().min(0).optional().describe('0 là cột tên, không đổi được'),
    acceptLoss: z
      .boolean()
      .default(false)
      .describe('Đồng ý để trống các ô không đổi sang kiểu mới được'),
  }),
  output: Field,
  permission: 'data.build',
  http: { method: 'PATCH', path: '/v1/fields/:id' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, input) => {
    const { id, name, type, choices, due, single, currency, auto, formula, position, acceptLoss } =
      input
    const { table, field: before } = await openField(ctx, id)
    let field = before
    if (name && name !== field.name) {
      await assertFieldName(ctx.tx, table.id, name, id)
      await ctx.tx.update(dataFields).set({ name }).where(eq(dataFields.id, id))
    }
    if (type && type !== field.type) {
      if (id === table.primary.id) assertPrimary(type)
      await assertNotRuling(ctx.tx, field)
      field = await convertField(ctx.tx, field, type, acceptLoss)
    }
    const options: FieldOptions = {}
    if (choices && field.type === 'select') {
      const known = new Set(field.choices.map((choice) => choice.id))
      const names = new Map(field.choices.map((choice) => [choice.name, choice.id]))
      options.choices = makeChoices(
        choices.map((choice) => {
          if (choice.id && !known.has(choice.id)) {
            throw new AppError('bad_request', `Lựa chọn "${choice.name}" có mã không thuộc cột này`)
          }
          return { ...choice, id: choice.id ?? names.get(choice.name) }
        }),
      )
    }
    if (due !== undefined && field.type === 'date') options.due = due
    if (single !== undefined && field.type === 'link') {
      if (single && !field.single) await assertSingle(ctx.tx, table, field)
      options.single = single
    }
    if (field.type === 'money' && (currency || type === 'money')) {
      options.currency = currency ?? usualCurrency(table.fields)
      await fitCurrency(ctx.tx, field, options.currency)
    }
    if (field.type === 'formula' && currency !== undefined) options.currency = currency
    if (auto && field.type === 'auto') options.auto = auto
    if (formula && field.type === 'formula') {
      options.formula = await readFormula(ctx.tx, ctx.principal, table, formula, id)
    }
    if (Object.keys(options).length > 0) {
      await ctx.tx
        .update(dataFields)
        .set({ options: sql`${dataFields.options} || ${JSON.stringify(options)}::jsonb` })
        .where(eq(dataFields.id, id))
      const kept = new Set(options.choices?.map((choice) => choice.id))
      if (options.choices && field.choices.some((choice) => !kept.has(choice.id))) {
        await requestSweep(ctx.tx, table.id)
      }
    }
    if (position !== undefined) await placeField(ctx, table.fields, id, position)
    await announce(ctx, { baseId: table.baseId, tableId: table.id }, 'updated')
    return show(ctx, table.id, id)
  },
})

export const deleteField = defineOperation({
  name: 'fields.delete',
  summary: 'Bỏ cột vào thùng rác cùng mọi giá trị, khôi phục được trong 30 ngày',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'data.build',
  http: { method: 'DELETE', path: '/v1/fields/:id' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { id }) => {
    const { table, field } = await openField(ctx, id)
    if (id === table.primary.id) {
      throw new AppError('bad_request', 'Không xóa được cột đầu tiên vì đó là tên của dòng')
    }
    await assertNotRuling(ctx.tx, field)
    await ctx.tx.update(dataFields).set({ deletedAt: new Date() }).where(eq(dataFields.id, id))
    if (SEARCHED.includes(field.type)) await requestSweep(ctx.tx, table.id)
    await announce(ctx, { baseId: table.baseId, tableId: table.id }, 'updated')
    return OK
  },
})

export const restoreField = defineOperation({
  name: 'fields.restore',
  summary: 'Lấy cột cùng các giá trị ra khỏi thùng rác',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Field,
  permission: 'data.build',
  http: { method: 'POST', path: '/v1/fields/:id/restore' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { id }) => {
    const [row] = await ctx.tx
      .select()
      .from(dataFields)
      .where(and(eq(dataFields.id, id), isNotNull(dataFields.deletedAt)))
    if (!row) throw notFound('cột trong thùng rác')
    const table = await loadTable(ctx.tx, ctx.principal, row.tableId, {
      need: 'build',
      lock: 'alter',
    })
    await assertFieldName(ctx.tx, table.id, row.name)
    const position = (table.fields.at(-1)?.position ?? 0) + 1
    await ctx.tx.update(dataFields).set({ deletedAt: null, position }).where(eq(dataFields.id, id))
    const field = (await findFields(ctx.tx, [table.id])).find((item) => item.id === id)
    if (!field) throw notFound('cột')
    if (SEARCHED.includes(field.type)) await requestSweep(ctx.tx, table.id)
    await announce(ctx, { baseId: table.baseId, tableId: table.id }, 'updated')
    return show(ctx, table.id, id)
  },
})
