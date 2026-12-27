import type { Chart, ChartState } from '@simple/contracts'
import { request } from '../api'

export const chartApi = {
  read: () => request<ChartState>('GET', '/v1/chart'),
  save: (draft: Chart, version: number) =>
    request<{ version: number }>('PATCH', '/v1/chart', { draft, version }),
  publish: (version: number) =>
    request<{ version: number; publishedAt: string }>('POST', '/v1/chart/publish', { version }),
}
