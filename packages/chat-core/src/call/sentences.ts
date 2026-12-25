const SHORTEST = 24
const LONGEST = 600
const END = /[.!?…。！？]+["'”’)\]]*(?=\s)|\n+/g

/** Bỏ ký hiệu định dạng để giọng đọc không đọc dấu sao, dấu thăng hay địa chỉ web. */
export const speakable = (text: string) =>
  text
    .replace(/```[\s\S]*?(```|$)/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/^\s*(#{1,6}|>|[-*+])\s+/gm, '')
    .replace(/^\s*\|?[\s:|-]+\|?\s*$/gm, '')
    .replace(/\|/g, ', ')
    .replace(/[*_`~]+/g, '')
    .replace(/\p{Extended_Pictographic}\uFE0F?/gu, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,]+|[\s,]+$/g, '')
    .replace(/ (?=,)(?:, ?)+/g, ', ')

/**
 * Cắt chữ bot đang viết thành từng câu để đọc ngay, không chờ viết xong. Trả về vị trí đã đọc tới.
 * Câu quá ngắn được gộp với câu sau cho giọng đọc liền mạch.
 */
export function cutSentences(text: string, from: number, done: boolean) {
  const sentences: string[] = []
  let next = from
  const take = (end: number) => {
    const words = speakable(text.slice(next, end))
    if (/[\p{L}\p{N}]/u.test(words)) sentences.push(...split(words))
    next = end
  }
  END.lastIndex = from
  for (let found = END.exec(text); found; found = END.exec(text)) {
    const end = found.index + found[0].length
    const piece = text.slice(next, end)
    // Đang ở giữa một khối mã thì chờ khối đó đóng lại.
    if ((piece.match(/```/g)?.length ?? 0) % 2 === 1) continue
    if (piece.trim().length >= SHORTEST) take(end)
  }
  if (done) take(text.length)
  return { sentences, next }
}

function split(words: string): string[] {
  if (words.length <= LONGEST) return [words]
  const space = words.lastIndexOf(' ', LONGEST)
  const end = space > 0 ? space : LONGEST
  return [words.slice(0, end), ...split(words.slice(end).trim())]
}
