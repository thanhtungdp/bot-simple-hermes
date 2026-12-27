import { ChartState } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { readChart } from '../chart.repo'

export const getChart = defineOperation({
  name: 'chart.get',
  summary: 'Đọc sơ đồ tổ chức: ai phụ trách việc gì. Bản nháp chỉ có khi được sửa sơ đồ',
  kind: 'query',
  input: z.object({}),
  output: ChartState,
  permission: null,
  http: { method: 'GET', path: '/v1/chart' },
  mcp: { expose: true },
  handler: ({ tx, principal }) => readChart(tx, principal.permissions.has('chart.edit')),
})
