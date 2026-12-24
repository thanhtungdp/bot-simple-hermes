import { searchKey } from './index'

/** Khóa tìm kiếm kèm vị trí của từng ký tự trong chữ gốc, vì bỏ dấu có thể đổi độ dài. */
function indexed(text: string) {
  let key = ''
  const at: number[] = []
  let position = 0
  for (const char of text) {
    const plain = searchKey(char)
    key += plain
    for (let i = 0; i < plain.length; i++) at.push(position)
    position += char.length
  }
  at.push(text.length)
  return { key, at }
}

export type Match = [start: number, end: number]

/** Những đoạn khớp với các từ đang tìm, không phân biệt dấu, đã gộp phần chồng nhau. */
export function findMatches(text: string, query: string): Match[] {
  const { key, at } = indexed(text)
  const found: Match[] = []
  for (const word of searchKey(query).split(/\s+/).filter(Boolean)) {
    for (let from = key.indexOf(word); from >= 0; from = key.indexOf(word, from + word.length)) {
      found.push([at[from] ?? 0, at[from + word.length] ?? text.length])
    }
  }
  const merged: Match[] = []
  for (const [start, end] of found.sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1)
    if (last && start <= last[1]) last[1] = Math.max(last[1], end)
    else merged.push([start, end])
  }
  return merged
}

const BEFORE = 24

/** Cắt bớt phần đầu để chỗ khớp luôn nằm trong tầm nhìn của một dòng ngắn. */
export function snippetOf(text: string, query: string): string {
  const first = findMatches(text, query)[0]?.[0] ?? 0
  if (first <= BEFORE) return text
  const space = text.indexOf(' ', first - BEFORE)
  return `… ${text.slice(space >= 0 && space < first ? space + 1 : first)}`
}
