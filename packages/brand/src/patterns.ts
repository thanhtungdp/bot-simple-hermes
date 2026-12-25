/** Hình lặp vẽ bằng nét mảnh, đặt phía sau tin nhắn. Màu do theme quyết định. */

/** Nét vẽ nhỏ, khung 24 × 24. */
const SHAPES = {
  bubble: 'M5 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
  heart: 'M12 20S4 15 4 9a4 4 0 0 1 8-1.500A4 4 0 0 1 20 9c0 6-8 11-8 11Z',
  plane: 'M21 3 3 10l7 3 3 7ZM21 3 10 13',
  star: 'm12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8Z',
  cup: 'M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5ZM16 10h2a2.500 2.500 0 0 1 0 5h-2M8 2v3M12 2v3',
  smile: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9 9.500v.5M15 9.500v.5M8.500 14.500q3.500 3 7 0',
  leaf: 'M5 19C4 10 10 4 20 4c0 10-6 16-15 15ZM5 19 14 10',
  bell: 'M6 16v-5.500a6 6 0 0 1 12 0V16l2 2H4ZM10 21h4',
  music:
    'M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0ZM19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0Z',
  clip: 'm20 11-8.500 8.500a5 5 0 0 1-7-7L13 4a3.300 3.300 0 0 1 4.700 4.700l-8.300 8.300a1.700 1.700 0 0 1-2.400-2.400L14.500 7',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600 19 19M19 5l-1.400 1.400M6.400 17.600 5 19',
  dot: 'M12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z',
} as const

type Shape = keyof typeof SHAPES
/** Hình, vị trí ngang, dọc, góc xoay. */
type Placed = readonly [Shape, number, number, number]

interface Tile {
  width: number
  height: number
  /** Nội dung SVG, thừa hưởng màu và nét từ thẻ ngoài. */
  body: string
}

const scatter = (size: number, scale: number, placed: readonly Placed[]): Tile => ({
  width: size,
  height: size,
  body: placed
    .map(
      ([shape, x, y, turn]) =>
        `<path transform="translate(${x} ${y}) rotate(${turn}) scale(${scale}) translate(-12 -12)" d="${SHAPES[shape]}"/>`,
    )
    .join(''),
})

const TILES = {
  doodle: scatter(260, 1.15, [
    ['bubble', 30, 32, -12],
    ['heart', 94, 24, 14],
    ['plane', 160, 36, 8],
    ['cup', 226, 30, -8],
    ['smile', 60, 88, 10],
    ['bell', 126, 84, -14],
    ['star', 192, 92, 16],
    ['leaf', 24, 146, -20],
    ['music', 88, 150, 8],
    ['clip', 156, 144, 20],
    ['sun', 232, 152, 0],
    ['plane', 56, 210, -24],
    ['bubble', 122, 212, 10],
    ['heart', 188, 206, -16],
    ['dot', 240, 98, 0],
    ['dot', 8, 90, 0],
    ['star', 236, 228, -10],
  ]),
  hearts: scatter(180, 0.95, [
    ['heart', 26, 28, -14],
    ['dot', 76, 18, 0],
    ['star', 118, 34, 12],
    ['bubble', 66, 78, 10],
    ['dot', 20, 88, 0],
    ['heart', 146, 96, 16],
    ['star', 28, 142, -12],
    ['dot', 108, 118, 0],
    ['bubble', 96, 158, -10],
    ['dot', 162, 158, 0],
  ]),
  leaves: scatter(170, 1.35, [
    ['leaf', 32, 32, 0],
    ['leaf', 112, 48, 90],
    ['leaf', 54, 112, 200],
    ['leaf', 136, 134, 300],
    ['dot', 78, 72, 0],
    ['dot', 158, 90, 0],
    ['dot', 18, 76, 0],
    ['dot', 92, 156, 0],
  ]),
  dots: {
    width: 26,
    height: 26,
    body: '<path stroke-width="3" d="M7 7h.01M20 20h.01"/>',
  },
  waves: {
    width: 120,
    height: 48,
    body: '<path d="M0 12q15-12 30 0t30 0 30 0 30 0M0 36q15-12 30 0t30 0 30 0 30 0"/>',
  },
  grid: {
    width: 56,
    height: 56,
    body: '<path d="M28 4 52 28 28 52 4 28ZM28 20l8 8-8 8-8-8Z"/>',
  },
} satisfies Record<string, Tile>

export type Pattern = keyof typeof TILES

/** Một lớp nền CSS lặp lại hình này. */
export function patternLayer(pattern: Pattern, color: string, opacity: number, scale = 1): string {
  const { width, height, body } = TILES[pattern]
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" fill="none" ` +
    `stroke="${color}" stroke-opacity="${opacity}" stroke-width="1.6" stroke-linecap="round" ` +
    `stroke-linejoin="round">${body}</svg>`
  const size = `${width * scale}px ${height * scale}px`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0 / ${size}`
}

/** Cả tấm nền vẽ bằng SVG, cho nơi không có nền lặp của CSS. */
export function patternSheet(pattern: Pattern, color: string, opacity: number): string {
  const { width, height, body } = TILES[pattern]
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><defs>` +
    `<pattern id="p" width="${width}" height="${height}" patternUnits="userSpaceOnUse">` +
    `<g fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="1.6" ` +
    `stroke-linecap="round" stroke-linejoin="round">${body}</g></pattern></defs>` +
    `<rect width="100%" height="100%" fill="url(#p)"/></svg>`
  )
}
