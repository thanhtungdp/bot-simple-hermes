/** Màu nền ảnh đại diện của người, chọn theo tên nên luôn cố định. */
const PERSON_COLORS = ['#FFD9AE', '#CFE2FF', '#D3F5CA', '#EAD9FF', '#FFD3DF', '#C9F0EC'] as const

export function personColor(seed: string): string {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0
  return PERSON_COLORS[hash % PERSON_COLORS.length] ?? PERSON_COLORS[0]
}
