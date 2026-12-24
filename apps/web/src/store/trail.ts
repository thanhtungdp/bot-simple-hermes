import type { CacheSnapshot } from 'virtua'
import type { Place } from './chat-store'

/** Chỗ đang đọc trong một danh sách tin. */
export interface Spot {
  /** Tin nằm ở mép trên khung nhìn. */
  seq: number
  /** Số điểm ảnh đã cuộn qua đầu tin đó. */
  shift: number
  /** Đang ở cuối thì lần sau vẫn về cuối, kể cả khi có thêm tin mới. */
  atEnd: boolean
  /** Tin mới nhất đã thấy khi còn ở cuối. */
  seen: number
}

/** Chiều cao từng tin đã đo, để mở lại là đứng đúng chỗ ngay từ khung hình đầu. */
export interface Measured {
  cache: CacheSnapshot
  firstKey: string
  width: number
}

type Corner = Pick<Place, 'threadId' | 'topicId'>

interface Saved {
  last: string | null
  places: Record<string, Corner>
  spots: Record<string, Spot>
  /** Vị trí cuộn của các danh sách khác. */
  scrolls: Record<string, number>
  panelOpen?: boolean
}

const EMPTY: Saved = { last: null, places: {}, spots: {}, scrolls: {} }

function read(storage: Storage | undefined, key: string): Saved {
  try {
    return { ...structuredClone(EMPTY), ...JSON.parse(storage?.getItem(key) ?? '{}') }
  } catch {
    return structuredClone(EMPTY)
  }
}

/**
 * Nhớ việc đang làm dở ở từng cuộc trò chuyện: topic, luồng đang mở và chỗ đang đọc. Chỉ giữ mã và
 * vị trí, không giữ nội dung tin. Nằm trong `sessionStorage` nên tải lại trang vẫn còn.
 */
export class Trail {
  private readonly saved: Saved
  private readonly measured = new Map<string, Measured>()
  private readonly key: string

  constructor(
    userId: string,
    private readonly storage: Storage | undefined = globalThis.sessionStorage,
  ) {
    this.key = `simple.trail.${userId}`
    this.saved = read(storage, this.key)
    globalThis.addEventListener?.('pagehide', this.save)
  }

  /** Cuộc trò chuyện mở gần nhất. */
  get last() {
    return this.saved.last
  }
  get panelOpen() {
    return this.saved.panelOpen
  }

  visit({ conversationId, threadId, topicId }: Place) {
    this.saved.last = conversationId
    this.saved.places[conversationId] = { threadId, topicId }
  }
  placeOf(conversationId: string): Place {
    const corner = this.saved.places[conversationId] ?? { threadId: null, topicId: null }
    return { conversationId, ...corner }
  }
  /** Đã rời khỏi cuộc trò chuyện. */
  forget(conversationId: string) {
    delete this.saved.places[conversationId]
    if (this.saved.last === conversationId) this.saved.last = null
  }

  spotOf = (key: string): Spot | undefined => this.saved.spots[key]
  keepSpot(key: string, spot: Spot) {
    this.saved.spots[key] = spot
  }
  measuredOf = (key: string) => this.measured.get(key)
  keepMeasured(key: string, measured: Measured) {
    this.measured.set(key, measured)
  }

  scrollOf = (key: string) => this.saved.scrolls[key] ?? 0
  keepScroll(key: string, top: number) {
    this.saved.scrolls[key] = top
  }
  keepPanel(open: boolean) {
    this.saved.panelOpen = open
  }

  close() {
    this.save()
    globalThis.removeEventListener?.('pagehide', this.save)
  }

  private save = () => {
    try {
      this.storage?.setItem(this.key, JSON.stringify(this.saved))
    } catch {
      // Hết chỗ lưu thì lần tải lại sau chỉ mất vị trí đang đọc.
    }
  }
}
