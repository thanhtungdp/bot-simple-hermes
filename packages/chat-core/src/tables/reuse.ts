/**
 * Dữ liệu vừa tải giống bản đang giữ tới đâu thì dùng lại đúng bản cũ tới đó, để màn hình chỉ vẽ lại
 * phần thật sự đổi.
 */
export function reuse<T>(before: unknown, next: T): T {
  if (Object.is(before, next)) return next
  if (typeof before !== 'object' || typeof next !== 'object' || !before || !next) return next
  if (Array.isArray(before) !== Array.isArray(next)) return next
  if (Array.isArray(before) && Array.isArray(next)) {
    const known = new Map(before.map((item) => [item?.id, item]))
    const items = next.map((item, index) =>
      reuse(item?.id === undefined ? before[index] : known.get(item.id), item),
    )
    const same = items.length === before.length && items.every((item, i) => item === before[i])
    return (same ? before : items) as T
  }
  const old = before as Record<string, unknown>
  const entries = Object.entries(next).map(([key, value]) => [key, reuse(old[key], value)] as const)
  const same =
    entries.length === Object.keys(old).length &&
    entries.every(([key, value]) => key in old && value === old[key])
  return (same ? before : Object.fromEntries(entries)) as T
}
