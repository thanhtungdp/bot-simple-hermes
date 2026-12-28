import {
  type ChatEngine,
  chatPlace,
  type ForwardSource,
  type GalleryItem,
  gallery,
  type Place,
} from '@simple/chat-core'
import type { CellInput, FileInfo } from '@simple/contracts'
import { router, useGlobalSearchParams, useSegments } from 'expo-router'
import { useEngine } from '../state/chat'
import { usePanes } from '../state/panes'

type Spot = Pick<Place, 'conversationId'> & Partial<Place>

const chatHref = ({ conversationId, topicId }: Spot, at?: number) => ({
  pathname: '/c/[id]' as const,
  params: {
    id: conversationId,
    topic: topicId ?? '',
    at: at ? `${at}` : '',
    key: at ? stamp() : '',
  },
})
const threadHref = (conversationId: string, threadId: string, at?: number) => ({
  pathname: '/t/[id]/[threadId]' as const,
  params: { id: conversationId, threadId, at: at ? `${at}` : '', key: at ? stamp() : '' },
})
/** Bấm lại đúng kết quả cũ vẫn phải nhảy, nên mỗi lần có một mã riêng. */
const stamp = () => Date.now().toString(36)

const ROOMS = ['c', 't', 'info', 'storage', 'add', 'members']
/** Cuộc trò chuyện đang mở, để tô đậm trong danh sách khi có hai cột. */
export const useOpenRoom = () => {
  const { id } = useGlobalSearchParams<{ id?: string }>()
  const [, screen] = useSegments() as string[]
  return screen && ROOMS.includes(screen) ? id : undefined
}

/** Bot đang được soạn thread mới. */
export const useDraftRoom = () => {
  const { id } = useGlobalSearchParams<{ id?: string }>()
  const [, screen] = useSegments() as string[]
  return screen === 'new-thread' ? id : undefined
}

/** Thread đang mở, để tô đậm trong danh sách của chế độ làm việc. */
export const useOpenThread = () => {
  const { id, topic } = useGlobalSearchParams<{ id?: string; topic?: string }>()
  const [, screen] = useSegments() as string[]
  return screen === 'c' ? topic || id : undefined
}

/** Bảng đang mở ở khung bên phải khi có hai cột. */
export const useOpenTable = () => {
  const { id, tableId } = useGlobalSearchParams<{ id?: string; tableId?: string }>()
  const [, screen] = useSegments() as string[]
  if (screen === 'table') return id
  return screen === 'row' || screen === 'new-row' ? tableId : undefined
}

export function useGo() {
  const engine: ChatEngine = useEngine()
  const { wide } = usePanes()
  const room = useOpenRoom()
  const inData = useOpenTable() !== undefined
  const [, screen] = useSegments() as string[]
  const drafting = screen === 'new-thread'
  /** Hai cột thì thay khung bên phải, một cột thì đẩy thêm một màn hình. */
  const chat = (spot: Spot, at?: number) => {
    const href = chatHref(spot, at)
    if (room === undefined && !(wide && (inData || drafting))) return router.push(href)
    if (wide || at) return router.dismissTo(href)
    router.push(href)
  }
  return {
    chat,
    /** Mở lại đúng topic đang xem dở lần trước. */
    room: (conversationId: string) => {
      if (room === conversationId) return
      const { conversations } = engine.store.getState()
      const conversation = conversations.find(({ id }) => id === conversationId)
      chat(chatPlace(conversation, engine.trail.placeOf(conversationId)))
    },
    /** Ô soạn thread mới. Hai cột thì nó thay khung bên phải. */
    newThread: (conversationId: string) => {
      const href = { pathname: '/new-thread/[id]' as const, params: { id: conversationId } }
      if (drafting) router.setParams({ id: conversationId })
      else if (wide) router.dismissTo(href)
      else router.push(href)
    },
    /** Việc đầu tiên đã gửi: ô soạn nhường chỗ cho chính thread đó. */
    started: (conversationId: string, topicId: string) =>
      router.dismissTo(chatHref({ conversationId, topicId })),
    thread: (conversationId: string, threadId: string, at?: number) =>
      router.push(threadHref(conversationId, threadId, at)),
    message: (spot: Spot, seq: number) =>
      // Bình luận của dòng đang mở: nhảy tới tin ngay trong trang đó.
      engine.store.getState().rooms[spot.conversationId]
        ? router.setParams({ at: `${seq}`, key: stamp() })
        : spot.threadId
          ? router.push(threadHref(spot.conversationId, spot.threadId, seq))
          : chat(spot, seq),
    forward: ({ kind, id, conversationId }: ForwardSource) =>
      router.push({
        pathname: '/forward/[id]',
        params: { id, kind, from: conversationId ?? '' },
      }),
    /** `among` là danh sách đang xem, để lướt sang file bên cạnh và nhảy về đúng tin. */
    file: (id: string, conversationId: string, among: GalleryItem[] = []) => {
      gallery.setState({ items: among, loose: [] })
      router.push({ pathname: '/file/[id]', params: { id, conversationId } })
    },
    /** File không nằm trong tin nào, như ảnh trong ô của bảng dữ liệu. */
    looseFile: (id: string, loose: FileInfo[]) => {
      gallery.setState({ items: [], loose })
      router.push({ pathname: '/file/[id]', params: { id } })
    },
    /** Hai cột thì bảng thay khung bên phải, vì danh sách bảng vẫn nằm bên trái. */
    table: (id: string) => {
      const href = { pathname: '/table/[id]' as const, params: { id } }
      if (wide) router.dismissTo(href)
      else router.push(href)
    },
    record: ({ tableId, id, tab }: { tableId: string; id: string; tab?: string }) =>
      router.push({ pathname: '/row/[id]', params: { id, tableId, ...(tab && { tab }) } }),
    /** Dòng mới chỉ được tạo khi bấm lưu. `preset` là các ô điền sẵn. */
    newRecord: (tableId: string, preset: Record<string, CellInput> = {}) =>
      router.push({ pathname: '/new-row', params: { tableId, preset: JSON.stringify(preset) } }),
    /** Đóng khung xem file rồi mở đúng tin đã gửi nó. */
    leaveFile: ({ seq, ...spot }: GalleryItem) =>
      router.dismissTo(
        spot.threadId ? threadHref(spot.conversationId, spot.threadId, seq) : chatHref(spot, seq),
      ),
  }
}
