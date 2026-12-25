import type { SharedFile, SharedFilter, SharedLink } from '@simple/contracts'
import { FILE_GROUPS, type FileGroup } from '@simple/contracts/file-groups'
import { ApiError, api } from '../api'
import { PagedList } from './paged-list'

export type LibraryTab = 'image' | 'file' | 'link'
export type LibraryItem = SharedFile | SharedLink

/** Ảnh và video, file, link: kho của một cuộc trò chuyện, hoặc của mọi nơi mình đang tham gia. */
export const LIBRARY_TABS = [
  { id: 'image', label: 'storage.media', empty: 'room.noImages', search: 'storage.searchFiles' },
  { id: 'file', label: 'room.files', empty: 'room.noFiles', search: 'storage.searchFiles' },
  { id: 'link', label: 'room.links', empty: 'room.noLinks', search: 'storage.searchLinks' },
] as const satisfies { id: LibraryTab; label: string; empty: string; search: string }[]

/** Các loại file lọc được. Ảnh và video đã có mục riêng. */
export const LIBRARY_TYPES = (Object.keys(FILE_GROUPS) as FileGroup[]).filter(
  (group) => group !== 'image' && group !== 'video',
)

export const LIBRARY_PERIODS = [1, 7, 30, 90] as const

/** Lựa chọn trên thanh lọc. `any` là không lọc. */
export interface LibraryChoice {
  tab: LibraryTab
  search: string
  type: FileGroup | 'any'
  senderId: string
  days: string
}

export const ANY = 'any'

/** Từ 0 giờ của ngày cách đây `days - 1` hôm, để "hôm nay" là đúng ngày hôm nay. */
function startOf(days: number): string {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() - days + 1)
  return date.toISOString()
}

export function libraryFilter({ tab, search, type, senderId, days }: LibraryChoice): SharedFilter {
  const words = search.trim()
  return {
    ...(words && { search: words }),
    ...(tab === 'file' && type !== ANY && { type }),
    ...(senderId !== ANY && { senderId }),
    ...(days !== ANY && { since: startOf(Number(days)) }),
  }
}

export interface LibraryQuery {
  tab: LibraryTab
  /** Trống là mọi cuộc trò chuyện. */
  conversationId?: string | undefined
  filter?: SharedFilter
  limit?: number
}

export const isFile = (item: LibraryItem): item is SharedFile => 'file' in item

export function openLibrary({ tab, conversationId, filter, limit = 60 }: LibraryQuery) {
  return new PagedList<LibraryItem>({
    limit,
    cursorOf: (item) => (isFile(item) ? item.file.id : item.messageId),
    fetchPage: (before) => {
      const range = { ...filter, before, limit }
      return tab === 'link'
        ? api.sharedLinks(conversationId, range)
        : api.sharedFiles(conversationId, { ...range, kind: tab })
    },
  })
}

/** Máy chủ trước 0.20 chưa có kho chung cho mọi cuộc trò chuyện. */
export const lacksLibrary = (error: unknown) => error instanceof ApiError && error.status === 404

export type LibraryRow =
  | { type: 'day'; key: string; day: string }
  | { type: 'images'; key: string; items: SharedFile[] }
  | { type: 'file'; key: string; item: SharedFile }
  | { type: 'link'; key: string; item: SharedLink }

/** Chia thành từng hàng có tiêu đề ngày, để danh sách rất dài chỉ phải vẽ những hàng đang thấy. */
export function libraryRows(
  items: LibraryItem[],
  options: { tab: LibraryTab; columns: number; dayOf: (iso: string) => string },
): LibraryRow[] {
  const { tab, columns, dayOf } = options
  const rows: LibraryRow[] = []
  let today = ''
  for (const item of items) {
    const date = new Date(item.createdAt).toDateString()
    if (date !== today) {
      today = date
      rows.push({ type: 'day', key: date, day: dayOf(item.createdAt) })
    }
    const last = rows.at(-1)
    if (!isFile(item)) {
      rows.push({ type: 'link', key: `${item.messageId} ${item.url}`, item })
    } else if (tab === 'file') {
      rows.push({ type: 'file', key: item.file.id, item })
    } else if (last?.type === 'images' && last.items.length < columns) {
      last.items.push(item)
    } else {
      rows.push({ type: 'images', key: item.file.id, items: [item] })
    }
  }
  return rows
}
