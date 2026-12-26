import { Id, Table, TableLabels } from '@simple/contracts'
import { dataFields, dataTables } from '@simple/db'
import { eq } from 'drizzle-orm'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { announce } from '../announce'
import { describeTable } from '../describe'
import { loadTable } from '../tables.repo'

/** Không mở qua MCP, để bot không tự gỡ nhãn rồi đọc. */
export const setLabels = defineOperation({
  name: 'tables.setLabels',
  summary:
    'Đặt nhãn nhạy cảm cho bảng và cột. internal: không có trong thông báo đẩy và webhook. ' +
    'secret: thêm không xuất ra file, không vào tin tự động, bot không đọc trừ khi được cấp riêng',
  kind: 'mutation',
  input: TableLabels.extend({ id: Id }),
  output: Table,
  permission: 'data.build',
  http: { method: 'PATCH', path: '/v1/tables/:id/labels' },
  emits: ['table.changed'],
  handler: async (ctx, { id, table: label, fields }) => {
    const { tx, principal } = ctx
    const table = await loadTable(tx, principal, id, { need: 'build', lock: 'alter' })
    for (const { fieldId, level } of fields) {
      const field = table.fields.find((item) => item.id === fieldId)
      if (!field) throw new AppError('bad_request', 'Có cột không nằm trong bảng này')
      if (level === 'secret' && field === table.primary) {
        throw new AppError(
          'bad_request',
          `Cột ${field.name} là tên của dòng nên không đặt Mật được. Hãy đặt Mật cho cả bảng`,
        )
      }
      await tx.update(dataFields).set({ sensitivity: level }).where(eq(dataFields.id, fieldId))
    }
    if (label) await tx.update(dataTables).set({ sensitivity: label }).where(eq(dataTables.id, id))
    await announce(ctx, { baseId: table.baseId, tableId: id }, 'updated')
    return describeTable(tx, principal, id)
  },
})
