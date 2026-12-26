import { defaultWidth } from '@simple/chat-core'
import type { Field, ViewConfig } from '@simple/contracts'

export const ROW = 44
export const HEAD = 44
/** Cột số thứ tự. Trên điện thoại thì hẹp lại, và cột tên không chiếm quá nửa màn hình. */
const NUMBER = { wide: 56, compact: 46 }
const COMPACT_NAME = 156
/** Cột cuối chứa nút thêm cột. */
export const ADD = 56
/** Trình duyệt giới hạn chiều cao vùng cuộn, thấp nhất là Firefox khoảng 17,8 triệu px. */
const MAX_HEIGHT = 16_000_000
/** Vẽ thêm vài dòng ngoài khung để cuộn nhanh không thấy khoảng trống. */
const OVER_ROWS = 12
const OVER_WIDTH = 200
/** Mỗi lần thêm vài dòng thay vì từng dòng một, để đỡ vẽ lại. */
const STRIDE = 4
const BASE_EVERY = 500

export interface Columns {
  /** Độ rộng của cột số thứ tự. */
  number: number
  fields: Field[]
  widths: number[]
  /** Mép trái của từng cột, tính từ sau cột số thứ tự. */
  lefts: number[]
  total: number
}

export function layoutColumns(
  fields: readonly Field[],
  config: ViewConfig,
  compact = false,
): Columns {
  const shown = fields.filter(({ id }, index) => index === 0 || !config.hidden.includes(id))
  const widths = shown.map((field, index) => {
    const width = config.widths[field.id] ?? defaultWidth(field, index === 0)
    return compact && index === 0 ? Math.min(width, COMPACT_NAME) : width
  })
  const lefts: number[] = []
  let total = 0
  for (const width of widths) {
    lefts.push(total)
    total += width
  }
  return { number: compact ? NUMBER.compact : NUMBER.wide, fields: shown, widths, lefts, total }
}

/**
 * Bảng triệu dòng cao hơn mức trình duyệt cho phép, nên thanh cuộn được thu nhỏ theo tỉ lệ. Bảng vừa
 * thì tỉ lệ là 1 và mọi thứ cuộn như trang bình thường.
 */
export function scaleOf(rows: number, viewport: number) {
  const full = rows * ROW + HEAD
  const height = Math.min(full, MAX_HEIGHT)
  const ratio = height < full ? (full - viewport) / Math.max(1, height - viewport) : 1
  return { height, ratio, last: Math.max(0, full - viewport) }
}

export interface Range {
  /** Dòng làm mốc đặt vị trí. Ít đổi, nên cuộn thêm một dòng không phải vẽ lại các dòng cũ. */
  base: number
  from: number
  to: number
  left: number
  right: number
}

export function rangeOf(
  view: { top: number; left: number; width: number; height: number },
  rows: number,
  { number, lefts, widths }: Columns,
): Range {
  const first = Math.floor(view.top / ROW) - OVER_ROWS
  const last = Math.ceil((view.top + view.height) / ROW) + OVER_ROWS
  const from = Math.max(0, Math.floor(first / STRIDE) * STRIDE)
  const to = Math.min(rows - 1, Math.ceil(last / STRIDE) * STRIDE)
  const base = Math.floor(from / BASE_EVERY) * BASE_EVERY
  const inside = (index: number) => {
    const left = number + (lefts[index] ?? 0)
    return (
      left + (widths[index] ?? 0) > view.left - OVER_WIDTH &&
      left < view.left + view.width + OVER_WIDTH
    )
  }
  let left = 1
  while (left < lefts.length - 1 && !inside(left)) left += 1
  let right = left
  while (right < lefts.length - 1 && inside(right + 1)) right += 1
  return { base, from, to, left, right }
}
