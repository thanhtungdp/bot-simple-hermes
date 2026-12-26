import {
  Id,
  MAX_RECORDS_PER_CALL,
  RecordFields,
  RecordFormat,
  RecordIds,
  RecordImport,
  RecordImported,
  TableRecord,
} from '@simple/contracts'
import { z } from 'zod'
import { defineOperation, type OperationContext } from '../../../kernel/operation'
import { loadTable, startWriting } from '../../tables'
import { importRecords } from '../import'
import { contextFor, findRows, toRecords } from '../records.repo'
import { upsertRecords } from '../upsert'
import { createRecords, moveRecords, type Target, updateRecords } from '../write'

const Records = z.object({ items: z.array(TableRecord) })
const Moved = z.object({ ids: z.array(Id) })

const open = async (ctx: OperationContext, tableId: string): Promise<Target> => {
  const table = await loadTable(ctx.tx, ctx.principal, tableId, { need: 'edit', lock: 'write' })
  await startWriting(ctx.tx, tableId)
  return { table, directory: (await contextFor(ctx.tx, table)).directory }
}

const show = async (
  ctx: OperationContext,
  { table, directory }: Target,
  ids: readonly string[],
  format: 'ids' | 'names',
) =>
  toRecords(ctx.tx, ctx.principal, await findRows(ctx.tx, table, ids), {
    fields: table.fields,
    directory,
    format,
  })

export const createRecordsOp = defineOperation({
  name: 'records.create',
  summary: 'Thêm dòng, nhiều nhất 500 dòng một lần. Một ô sai thì không dòng nào được thêm',
  kind: 'mutation',
  input: z.object({
    tableId: Id,
    records: z.array(RecordFields).min(1).max(MAX_RECORDS_PER_CALL),
    format: RecordFormat,
  }),
  output: Records,
  permission: 'data.write',
  http: { method: 'POST', path: '/v1/tables/:tableId/records' },
  mcp: { expose: true },
  emits: ['records.changed'],
  handler: async (ctx, { tableId, records, format }) => {
    const target = await open(ctx, tableId)
    const ids = await createRecords(ctx, target, records)
    return { items: await show(ctx, target, ids, format) }
  },
})

export const updateRecordsOp = defineOperation({
  name: 'records.update',
  summary: 'Sửa các ô được gửi lên, ô khác giữ nguyên. Nhiều nhất 500 dòng một lần',
  kind: 'mutation',
  input: z.object({
    tableId: Id,
    records: z
      .array(z.object({ id: Id, fields: RecordFields }))
      .min(1)
      .max(MAX_RECORDS_PER_CALL),
    format: RecordFormat,
  }),
  output: Records,
  permission: 'data.write',
  http: { method: 'PATCH', path: '/v1/tables/:tableId/records' },
  mcp: { expose: true },
  emits: ['records.changed'],
  handler: async (ctx, { tableId, records, format }) => {
    const target = await open(ctx, tableId)
    const ids = await updateRecords(ctx, target, records)
    return { items: await show(ctx, target, ids, format) }
  },
})

export const upsertRecordsOp = defineOperation({
  name: 'records.upsert',
  summary: 'Sửa dòng có cùng khóa, chưa có thì thêm. Dùng để đồng bộ từ phần mềm khác',
  kind: 'mutation',
  input: z.object({
    tableId: Id,
    keyField: z.string().min(1).max(80).describe('Cột làm khóa, ví dụ Mã đơn'),
    records: z.array(RecordFields).min(1).max(MAX_RECORDS_PER_CALL),
    format: RecordFormat,
  }),
  output: Records.extend({ created: z.number().int(), updated: z.number().int() }),
  permission: 'data.write',
  http: { method: 'POST', path: '/v1/tables/:tableId/upsert' },
  mcp: { expose: true },
  emits: ['records.changed'],
  handler: async (ctx, { tableId, keyField, records, format }) => {
    const target = await open(ctx, tableId)
    const { ids, ...counts } = await upsertRecords(ctx, target, keyField, records)
    return { items: await show(ctx, target, ids, format), ...counts }
  },
})

export const importRecordsOp = defineOperation({
  name: 'records.import',
  summary:
    'Nhập dòng từ file, nhiều nhất 500 dòng một lần. Ô không đọc được thì bỏ qua và báo lại, ' +
    'dòng vẫn được ghi. Có keyField thì sửa dòng trùng khóa',
  kind: 'mutation',
  input: RecordImport,
  output: RecordImported,
  permission: 'data.write',
  http: { method: 'POST', path: '/v1/tables/:tableId/import' },
  mcp: { expose: true },
  emits: ['records.changed'],
  handler: async (ctx, { tableId, ...input }) =>
    importRecords(ctx, await open(ctx, tableId), input),
})

export const deleteRecordsOp = defineOperation({
  name: 'records.delete',
  summary: 'Bỏ các dòng vào thùng rác, khôi phục được trong 30 ngày',
  kind: 'mutation',
  input: z.object({ tableId: Id, ids: RecordIds }),
  output: Moved,
  permission: 'data.write',
  http: { method: 'POST', path: '/v1/tables/:tableId/records/delete' },
  mcp: { expose: true },
  emits: ['records.changed'],
  handler: async (ctx, { tableId, ids }) => {
    const { table } = await open(ctx, tableId)
    return { ids: await moveRecords(ctx, table, ids, 'deleted') }
  },
})

export const restoreRecordsOp = defineOperation({
  name: 'records.restore',
  summary: 'Lấy các dòng ra khỏi thùng rác',
  kind: 'mutation',
  input: z.object({ tableId: Id, ids: RecordIds }),
  output: Moved,
  permission: 'data.write',
  http: { method: 'POST', path: '/v1/tables/:tableId/records/restore' },
  mcp: { expose: true },
  emits: ['records.changed'],
  handler: async (ctx, { tableId, ids }) => {
    const { table } = await open(ctx, tableId)
    return { ids: await moveRecords(ctx, table, ids, 'restored') }
  },
})
