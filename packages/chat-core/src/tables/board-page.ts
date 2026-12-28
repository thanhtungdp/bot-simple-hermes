import type { CellInput, MapBox, Me, RecordPlace, TableRecord } from '@simple/contracts'
import type { Locale } from '@simple/i18n'
import type { GanttFields, GanttScale } from './gantt'

/**
 * Trong app, bản đồ và Gantt là hai trang web nằm sẵn trong máy. Dữ liệu, quyền và mọi tấm trượt là của
 * app, trang chỉ vẽ. Đây là những gì hai bên nói với nhau.
 */
export interface MapCamera {
  lat: number
  lng: number
  zoom: number
}
export interface MapPage {
  places: RecordPlace[]
  box: MapBox | null
  /** Đổi thì đưa mọi điểm vào tầm nhìn. */
  fitKey: string
  start: MapCamera | null
  /** Màu theo mã lựa chọn. Trống là không tô màu. */
  colors: Record<string, string> | null
  selected: string | null
}
export interface PickPage {
  value: { lat: number; lng: number } | null
}
export interface GanttPage {
  by: GanttFields
  /** Tên của cột đầu. */
  head: string
  count: number | null
  round: number
  editable: boolean
  scale: GanttScale
  opened: string | null
}
/** Các dòng quanh chỗ đang xem. */
export interface GanttSlice {
  from: number
  items: { record: TableRecord; title: string }[]
}
export interface BoardState {
  locale: Locale
  theme: { id: string; dark: boolean }
  reading: Me['reading']
  /** Phần dưới màn hình bị app che. */
  bottom: number
  map: MapPage
  pick: PickPage
  gantt: GanttPage
  slice: GanttSlice
}

export type ToBoard = { type: 'state'; state: Partial<BoardState> }
export type FromBoard =
  | { type: 'ready' }
  | { type: 'failed'; reason: string }
  /** Rung nhẹ. */
  | { type: 'lift' }
  | { type: 'look'; box: MapBox; camera: MapCamera }
  /** Bấm một ghim, hoặc một cụm mà mọi dòng ở cùng một chỗ. `null` là bấm ra ngoài. */
  | { type: 'places'; places: RecordPlace[] | null }
  | { type: 'hold'; lat: number; lng: number }
  | { type: 'picked'; lat: number; lng: number }
  | { type: 'show'; from: number; to: number }
  | { type: 'edit'; id: string; cells: Record<string, string> }
  | { type: 'open'; id: string }
  | { type: 'add'; cells: Record<string, CellInput> }
  | { type: 'scale'; scale: GanttScale }
