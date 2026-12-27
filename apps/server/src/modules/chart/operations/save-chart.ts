import { Chart } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { announce } from '../announce'
import { writeChart } from '../chart.repo'
import { checkChart } from '../check'

export const saveChart = defineOperation({
  name: 'chart.save',
  summary: 'Lưu cả bản nháp sơ đồ tổ chức. Người khác chưa thấy cho tới khi công bố',
  kind: 'mutation',
  input: z.object({
    draft: Chart,
    version: z.number().int().min(0).describe('Số phiên bản đọc được từ chart.get'),
  }),
  output: z.object({ version: z.number().int() }),
  permission: 'chart.edit',
  http: { method: 'PATCH', path: '/v1/chart' },
  mcp: { expose: true },
  emits: ['chart.changed'],
  handler: async (ctx, { draft, version }) => {
    await checkChart(ctx.tx, draft)
    const row = await writeChart(ctx.tx, version, { draft })
    await announce(ctx, 'saved', row.version, draft)
    return { version: row.version }
  },
})
