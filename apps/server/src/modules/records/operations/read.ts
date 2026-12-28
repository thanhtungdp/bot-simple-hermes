import {
  Id,
  RecordChange,
  RecordFormat,
  RecordGroups,
  RecordGroupsQuery,
  RecordPage,
  RecordPlaces,
  RecordPlacesQuery,
  RecordQuery,
  RecordSummary,
  RecordSummaryQuery,
  RelatedGroup,
  TableRecord,
  WholePage,
  WholeQuery,
} from '@simple/contracts'
import { dataChanges } from '@simple/db'
import { and, desc, eq, lt } from 'drizzle-orm'
import { z } from 'zod'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { loadTable } from '../../tables'
import { groupRecords } from '../groups'
import { seenChanges } from '../history'
import { findPlaces } from '../places'
import { findPage, findRows, isVisible, readRecord } from '../records.repo'
import { findRelated } from '../related'
import { summarize } from '../summary'
import { readWhole } from '../whole'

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

export const groupedRecords = defineOperation({
  name: 'records.groups',
  summary: 'Gom dòng theo nhiều cột lồng nhau: mỗi nhóm có mấy dòng và tổng bao nhiêu',
  kind: 'query',
  input: RecordGroupsQuery,
  output: RecordGroups,
  permission: 'data.read',
  http: { method: 'POST', path: '/v1/tables/:tableId/groups' },
  mcp: { expose: true },
  handler: ({ tx, principal }, input) => groupRecords(tx, principal, input),
})

export const mappedRecords = defineOperation({
  name: 'records.places',
  summary: 'Các dòng nằm ở đâu trên bản đồ, theo một cột vị trí. Quá nhiều điểm thì gom lại',
  kind: 'query',
  input: RecordPlacesQuery,
  output: RecordPlaces,
  permission: 'data.read',
  http: { method: 'POST', path: '/v1/tables/:tableId/places' },
  mcp: { expose: true },
  handler: ({ tx, principal }, input) => findPlaces(tx, principal, input),
})

export const wholeTable = defineOperation({
  name: 'records.whole',
  summary: 'Tải trọn một bảng nhỏ để giữ trên máy, các lần sau chỉ lấy phần đã đổi',
  kind: 'query',
  input: WholeQuery,
  output: WholePage,
  permission: 'data.read',
  http: { method: 'POST', path: '/v1/tables/:tableId/whole' },
  handler: ({ tx, principal }, input) => readWhole(tx, principal, input),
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
  handler: async ({ tx, principal }, { tableId, id, format }) =>
    (await readRecord(tx, principal, { tableId, id, format })).record,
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
    const table = await loadTable(tx, principal, tableId)
    // Dòng ngoài phần được xem thì lịch sử của nó cũng vậy. Dòng trong thùng rác vẫn đọc được.
    if (principal.userId && !(await isVisible(tx, tableId, id))) throw notFound('dòng')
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
    const canSee = await seenChanges(tx, principal, table)
    return {
      items: rows.map((row) => ({
        ...row,
        changes: row.changes.filter(canSee).map(({ field, from, to }) => ({ field, from, to })),
        createdAt: row.createdAt.toISOString(),
      })),
    }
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
