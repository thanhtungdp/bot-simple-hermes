export interface Mentionable {
  kind: 'user' | 'agent'
  id: string
  name: string
}

const isWordChar = (char: string | undefined) => char !== undefined && /[\p{L}\p{N}_]/u.test(char)

/**
 * Tìm `@Tên` trong tin. Tên có dấu cách nên phải dò theo danh sách người và bot trong kênh,
 * tên dài được ưu tiên để "@Mai Anh" không bị hiểu thành "@Mai".
 */
export function findMentions<T extends Mentionable>(text: string, people: readonly T[]) {
  const lower = text.toLowerCase()
  const longestFirst = [...people].sort((a, b) => b.name.length - a.name.length)
  const found: { start: number; end: number; target: T }[] = []
  for (let at = lower.indexOf('@'); at >= 0; at = lower.indexOf('@', at + 1)) {
    if (isWordChar(lower[at - 1])) continue
    const target = longestFirst.find(
      ({ name }) =>
        lower.startsWith(name.toLowerCase(), at + 1) && !isWordChar(lower[at + 1 + name.length]),
    )
    if (target) found.push({ start: at, end: at + 1 + target.name.length, target })
  }
  return found
}
