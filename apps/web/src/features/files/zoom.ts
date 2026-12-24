import type { Ref } from 'react'

/** Các nút trên đầu trang điều khiển phần xem đang mở qua đây. */
export interface Zoomer {
  /** Phóng thêm hoặc thu lại quanh giữa khung nhìn. */
  by: (factor: number) => void
  reset: () => void
}

export interface ZoomProps {
  zoomer: Ref<Zoomer>
  /** Mức đang xem, 1 là vừa khung. */
  onZoom: (zoom: number) => void
}

export const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value))
