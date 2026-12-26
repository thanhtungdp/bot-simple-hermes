import { RecordExport } from '@simple/contracts'
import { sql } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { storeOf } from '../../tables'
import { planExport } from '../export/rows'
import { EXCEL_ROWS } from '../export/xlsx'

/** Kiểm tra trước khi gửi file. Không sửa gì, nhưng khai là `mutation` để nhật ký ghi ai đã xuất. */
export const exportRecords = defineOperation({
  name: 'records.export',
  summary: 'Tải bảng về thành file Excel hoặc CSV',
  kind: 'mutation',
  input: RecordExport,
  output: z.object({ name: z.string(), count: z.number().int() }),
  permission: 'data.export',
  handler: async ({ tx, principal }, input) => {
    const { table, where } = await planExport(tx, principal, input)
    const { rows } = await tx.execute<{ count: number }>(
      sql`select count(*)::int as count from ${storeOf(table.id)} t where ${where}`,
    )
    const count = rows[0]?.count ?? 0
    if (input.as === 'xlsx' && count >= EXCEL_ROWS) {
      throw new AppError(
        'bad_request',
        'Excel chỉ chứa được 1.048.575 dòng. Hãy lọc bớt hoặc tải về dạng CSV',
      )
    }
    return { name: table.name, count }
  },
})
