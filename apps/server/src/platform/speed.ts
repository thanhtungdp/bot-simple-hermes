import type { SpeedItem } from '@simple/contracts'

/** Mỗi thao tác giữ chừng này lần gần nhất, đủ để thấy mức thường gặp mà không tốn bộ nhớ. */
const KEPT = 200
const SHOWN = 8

const runs = new Map<string, { count: number; recent: number[] }>()

export function noteSpeed(operation: string, ms: number) {
  const item = runs.get(operation) ?? { count: 0, recent: [] }
  item.recent[item.count % KEPT] = ms
  item.count += 1
  runs.set(operation, item)
}

const at = (sorted: readonly number[], share: number) =>
  Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0)

/** Các thao tác chậm nhất. Trang Hệ thống tự kiểm tra máy chủ nên không tính chính nó. */
export const slowest = (): SpeedItem[] =>
  [...runs]
    .filter(([operation]) => !operation.startsWith('system.'))
    .map(([operation, { count, recent }]) => {
      const sorted = [...recent].sort((a, b) => a - b)
      return { operation, count, usualMs: at(sorted, 0.5), slowMs: at(sorted, 0.95) }
    })
    .sort((a, b) => b.slowMs - a.slowMs)
    .slice(0, SHOWN)
