import type { Chart, Me } from '@simple/contracts'
import type { Locale } from '@simple/i18n'
import type { Box } from './boxes'
import type { Holder } from './holders'

/**
 * Trong app, nền kéo thả là một trang web nằm sẵn trong máy, còn dữ liệu và mọi bảng chọn là của app.
 * Đây là những gì hai bên nói với nhau.
 */
export interface PageState {
  locale: Locale
  theme: { id: string; dark: boolean }
  reading: Me['reading']
  /** Đầu trang, thanh dưới của app và bàn phím che mất bao nhiêu điểm. */
  top: number
  bottom: number
  /** `rev` tăng mỗi khi app đổi sơ đồ. Trang sửa trên bản đã cũ thì app bỏ qua. */
  chart: { rev: number; shown: Chart; editing: boolean } | null
  /** Người, bot và cả những bot không có trong danh bạ. */
  holders: Holder[]
  /** Ghế đang mở chi tiết. */
  opened: string | null
  /** Lịch sử sửa nằm ở app, trang chỉ cần biết còn gì để hoàn tác không. */
  canUndo: boolean
}

export type ToPage =
  | { type: 'state'; state: Partial<PageState> }
  /** Ảnh đại diện app đã tải, vì trang này không đăng nhập vào máy chủ. */
  | { type: 'face'; id: string; image: string }
  | { type: 'look'; at: { seatId: string } | { departmentId: string } | 'all' }

export type FromPage =
  | { type: 'ready' }
  | { type: 'change'; rev: number; draft: Chart; group?: string }
  | { type: 'open'; seatId: string | null }
  | { type: 'menu'; box: Box }
  | { type: 'pick'; holderId: string }
  | { type: 'issues' }
  | { type: 'undo' }
  | { type: 'say'; text: string }
  /** Vừa nhấc một thẻ lên. */
  | { type: 'lift' }
  | { type: 'failed'; reason: string }

/** Tên hàm mà trang mở ra cho app gọi. */
export const PAGE_HEAR = 'simpleHear'
