import { createStore } from 'zustand/vanilla'

/** Một khung: một thread, hoặc ô soạn thread mới của một bot. */
export interface Spot {
  conversationId: string
  topicId: string | null
  fresh: boolean
}

export interface Panes {
  spots: Spot[]
  /** Khung đang chọn, trùng với địa chỉ trang. */
  active: string | null
}

const KEY = 'simple.panes'
export const MAX_PANES = 3
/** Hẹp hơn mức này thì câu trả lời và bảng số không đọc nổi. */
export const MIN_PANE = 340

export const spotKey = ({ conversationId, topicId, fresh }: Spot) =>
  fresh ? `new:${conversationId}` : (topicId ?? conversationId)

export const newPath = (conversationId: string) => `/c/${conversationId}/new`
export const spotPath = ({ conversationId, topicId, fresh }: Spot) =>
  fresh ? newPath(conversationId) : `/c/${conversationId}${topicId ? `/topic/${topicId}` : ''}`

/** Địa chỉ đổi: nơi đó đang mở thì chuyển sang khung ấy, chưa mở thì thay khung đang chọn. */
export function visit({ spots, active }: Panes, spot: Spot): Panes {
  const key = spotKey(spot)
  if (spots.some((item) => spotKey(item) === key)) return { spots, active: key }
  const at = spots.findIndex((item) => spotKey(item) === active)
  return { spots: at < 0 ? [spot] : spots.with(at, spot), active: key }
}

/** Mở thêm một khung. Hết chỗ thì bỏ khung cũ nhất, trừ khung đang chọn. */
export function addBeside({ spots, active }: Panes, spot: Spot, room: number): Panes {
  const key = spotKey(spot)
  if (spots.some((item) => spotKey(item) === key)) return { spots, active: key }
  let kept = spots
  while (kept.length > 0 && kept.length >= room) {
    const drop = kept.find((item) => spotKey(item) !== active) ?? kept[0]
    kept = kept.filter((item) => item !== drop)
  }
  return { spots: [...kept, spot], active: key }
}

/** Đóng một khung. Đang chọn đúng nó thì chuyển sang khung kế bên. */
export function without({ spots, active }: Panes, key: string): Panes {
  const at = spots.findIndex((item) => spotKey(item) === key)
  const left = spots.filter((item) => spotKey(item) !== key)
  const next = left[Math.min(Math.max(at, 0), left.length - 1)]
  return { spots: left, active: active === key ? (next ? spotKey(next) : null) : active }
}

/** Thread vừa mở xong thì thế chỗ ô soạn của nó. */
export function swap({ spots, active }: Panes, key: string, spot: Spot): Panes {
  return {
    spots: spots.map((item) => (spotKey(item) === key ? spot : item)),
    active: active === key ? spotKey(spot) : active,
  }
}

/** Vị trí khung đầu tiên còn hiện được. Đang thấy khung được chọn thì không xê dịch. */
export function firstShown({ spots, active }: Panes, room: number, from: number): number {
  const at = Math.max(
    0,
    spots.findIndex((item) => spotKey(item) === active),
  )
  const start = at < from ? at : at >= from + room ? at - room + 1 : from
  return Math.max(0, Math.min(start, spots.length - room))
}

function read(): Panes {
  try {
    const { spots, active } = JSON.parse(globalThis.sessionStorage?.getItem(KEY) ?? '')
    return { spots: Array.isArray(spots) ? spots.slice(0, MAX_PANES) : [], active: active ?? null }
  } catch {
    return { spots: [], active: null }
  }
}

/** Các khung đang mở. Tải lại trang vẫn còn, đóng thẻ trình duyệt thì thôi. */
export const panes = createStore(() => ({ ...read(), room: 1 }))

export function setPanes(next: Panes) {
  panes.setState({ spots: next.spots, active: next.active })
  try {
    globalThis.sessionStorage?.setItem(KEY, JSON.stringify(next))
  } catch {
    // Không lưu được thì tải lại trang chỉ còn khung đang chọn.
  }
}
