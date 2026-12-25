/** Nhân vật bot vẽ trong khung 64 × 64. Web và mobile cùng dùng các hình này. */
/** Ảnh thay cho hình khối vẫn giữ dáng tròn hoặc vuông đã chọn. Tính theo phần của cạnh. */
export const BOT_CORNERS = { round: 0.5, square: 0.28, hex: 0.38 } as const
/** Đang làm gì đó thì ảnh có thêm mặt bot nhỏ ở góc. */
export const BUSY_MOODS: readonly BotMood[] = ['typing', 'working', 'ask']

export const BOT_VIEWBOX = '0 0 64 64'
export const BOT_INK = '#171B26'
export const BOT_SCREEN_LIGHT = '#FFFFFF'

export const BOT_SHAPES = {
  round:
    'M32 5C17 5 5 15.5 5 29.5S17 54 32 54c3 0 5.8-.4 8.5-1.2L54 59l-2.5-12C56 42.5 59 36.5 59 29.5 59 15.5 47 5 32 5Z',
  square:
    'M19 6h26a13 13 0 0 1 13 13v21a13 13 0 0 1-13 13H28L13 60l1.5-8A13 13 0 0 1 6 40V19A13 13 0 0 1 19 6Z',
  hex: 'M26 6.5a12 12 0 0 1 12 0l14 8a12 12 0 0 1 6 10.4v10.2a12 12 0 0 1-6 10.4L53 58l-14-5a12 12 0 0 1-13-.5l-14-7a12 12 0 0 1-6-10.4V24.9a12 12 0 0 1 6-10.4Z',
} as const
export type BotShapeName = keyof typeof BOT_SHAPES

export const BOT_COLORS = [
  '#FF9A4D',
  '#2CC4B0',
  '#F582B5',
  '#A08BFF',
  '#5AB0FF',
  '#8CCB5E',
] as const

/** Sáu trạng thái trong bản thiết kế. */
export const BOT_MOODS = ['idle', 'typing', 'working', 'ask', 'done', 'sleep'] as const
export type BotMood = (typeof BOT_MOODS)[number]
