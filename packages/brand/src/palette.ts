/** Chữ trên các màu dưới đây, giữ nguyên ở cả nền sáng và nền tối. */
export const PERSON_INK = '#1B1B1E'

/** Màu nền ảnh đại diện của người, chọn theo tên nên luôn cố định. */
const PERSON_COLORS = ['#FFD9AE', '#CFE2FF', '#D3F5CA', '#EAD9FF', '#FFD3DF', '#C9F0EC'] as const

export function personColor(seed: string): string {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0
  return PERSON_COLORS[hash % PERSON_COLORS.length] ?? PERSON_COLORS[0]
}

/** Hai chữ cái đầu, theo cách gọi tên tiếng Việt. */
export const initialsOf = (name: string) => {
  const words = name.trim().split(/\s+/)
  const picked = words.length > 1 ? [words.at(-2), words.at(-1)] : words
  return picked.map((word) => word?.[0]?.toUpperCase() ?? '').join('')
}
