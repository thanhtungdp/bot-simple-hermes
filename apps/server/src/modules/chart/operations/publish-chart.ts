import { Timestamp } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { announce } from '../announce'
import { writeChart } from '../chart.repo'

/** Không mở qua MCP: bot soạn giúp được bản nháp, còn công bố cho cả công ty là việc của con người. */
export const publishChart = defineOperation({
  name: 'chart.publish',
  summary: 'Công bố bản nháp sơ đồ tổ chức cho cả công ty',
  kind: 'mutation',
  input: z.object({ version: z.number().int().min(0) }),
  output: z.object({ version: z.number().int(), publishedAt: Timestamp }),
  permission: 'chart.edit',
  http: { method: 'POST', path: '/v1/chart/publish' },
  emits: ['chart.changed'],
  handler: async (ctx, { version }) => {
    const publishedAt = new Date()
    const row = await writeChart(ctx.tx, version, {
      publish: true,
      publishedAt,
      publishedBy: ctx.userId,
    })
    await announce(ctx, 'published', row.version, row.live)
    return { version: row.version, publishedAt: publishedAt.toISOString() }
  },
})
