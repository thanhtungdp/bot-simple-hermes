import {
  Id,
  RecordChange,
  RecordFormat,
  RecordPage,
  RecordQuery,
  RecordSummary,
  RecordSummaryQuery,
  RelatedGroup,
  TableRecord,
} from '@simple/contracts'
import { dataChanges } from '@simple/db'
import { and, desc, eq, lt } from 'drizzle-orm'
import { z } from 'zod'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { loadTable } from '../../tables'
import { contextFor, findPage, findRows, toRecords } from '../records.repo'
import { findRelated } from '../related'
import { summarize } from '../summary'

// Đọc dòng dùng POST vì bộ lọc dài, không đặt vừa trên đường dẫn.

export const queryRecords = defineOperation({
  name: 'records.query',
  summary: 'Tìm, lọc và sắp xếp các dòng của một bảng, từng trang nhiều nhất 200 dòng',
  kind: 'query',
  input: RecordQuery,
  output: RecordPage,
  permission: 'data.read',
  http: { method: 'POST', path: '/v1/tables/:tableId/query' },
  mcp: { expose: true },
  handler: ({ tx, principal }, input) => findPage(tx, principal, input),
})

export const summarizeRecords = defineOperation({
  name: 'records.summarize',
  summary: 'Đếm dòng, cộng, trung bình, nhỏ nhất, lớn nhất. Gom nhóm được theo một cột',
  kind: 'query',
  input: RecordSummaryQuery,
  output: RecordSummary,
  permission: 'data.read',
  http: { method: 'POST', path: '/v1/tables/:tableId/summary' },
  mcp: { expose: true },
  handler: ({ tx, principal }, input) => summarize(tx, principal, input),
})

const One = z.object({ tableId: Id, id: Id })

export const getRecord = defineOperation({
  name: 'records.get',
  summary: 'Đọc một dòng',
  kind: 'query',
  input: One.extend({ format: RecordFormat }),
  output: TableRecord,
  permission: 'data.read',
  http: { method: 'GET', path: '/v1/tables/:tableId/records/:id' },
  mcp: { expose: true },
  handler: async ({ tx, principal }, { tableId, id, format }) => {
    const table = await loadTable(tx, principal, tableId)
    const { directory } = await contextFor(tx, table)
    const [item] = await toRecords(tx, principal, await findRows(tx, table, [id]), {
      fields: table.fields,
      directory,
      format,
    })
    if (!item) throw notFound('dòng')
    return item
  },
})

export const recordHistory = defineOperation({
  name: 'records.history',
  summary: 'Ai đã sửa gì ở một dòng, mới nhất trước',
  kind: 'query',
  input: One.extend({
    before: Id.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(30),
  }),
  output: z.object({ items: z.array(RecordChange) }),
  permission: 'data.read',
  http: { method: 'GET', path: '/v1/tables/:tableId/records/:id/history' },
  mcp: { expose: true },
  handler: async ({ tx, principal }, { tableId, id, before, limit }) => {
    await loadTable(tx, principal, tableId)
    const rows = await tx
      .select()
      .from(dataChanges)
      .where(
        and(
          eq(dataChanges.recordId, id),
          eq(dataChanges.tableId, tableId),
          before ? lt(dataChanges.id, before) : undefined,
        ),
      )
      .orderBy(desc(dataChanges.id))
      .limit(limit)
    return { items: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })) }
  },
})

export const relatedRecords = defineOperation({
  name: 'records.related',
  summary: 'Các dòng ở bảng khác đang liên kết tới dòng này, ví dụ mọi đơn của một khách',
  kind: 'query',
  input: One,
  output: z.object({ groups: z.array(RelatedGroup) }),
  permission: 'data.read',
  http: { method: 'GET', path: '/v1/tables/:tableId/records/:id/related' },
  mcp: { expose: true },
  handler: async ({ tx, principal }, { tableId, id }) => {
    const table = await loadTable(tx, principal, tableId)
    if ((await findRows(tx, table, [id])).length === 0) throw notFound('dòng')
    return { groups: await findRelated(tx, principal, { tableId, id }) }
  },
})
