import type { OperationContext } from '../../kernel/operation'
import { notifyLive } from '../../platform/live'

type Action = 'created' | 'updated' | 'deleted' | 'restored'

/** Báo cho webhook và các màn hình đang mở là khung của bộ dữ liệu vừa đổi. */
export async function announce(
  ctx: OperationContext,
  { baseId, tableId = null }: { baseId: string; tableId?: string | null },
  action: Action,
) {
  await ctx.emit('table.changed', { baseId, tableId, action })
  await notifyLive(ctx.tx, { type: 'tables' })
}
