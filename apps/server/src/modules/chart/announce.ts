import type { Chart, EventPayload } from '@simple/contracts'
import type { OperationContext } from '../../kernel/operation'
import { notifyLive } from '../../platform/live'

/** Báo cho webhook và các màn hình đang mở sơ đồ. */
export async function announce(
  ctx: OperationContext,
  action: EventPayload<'chart.changed'>['action'],
  version: number,
  { departments, seats }: Chart,
) {
  await ctx.emit('chart.changed', {
    action,
    version,
    departments: departments.length,
    seats: seats.length,
  })
  await notifyLive(ctx.tx, { type: 'chart', version, published: action === 'published' })
}
