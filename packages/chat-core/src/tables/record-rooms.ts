import type { Conversation, Message } from '@simple/contracts'
import { createStore } from 'zustand/vanilla'
import { ApiError } from '../api'
import type { ChatEngine } from '../engine'
import { PAGE } from '../history'
import { keepRoom, upgraded } from '../rooms'
import { dataApi } from './api'
import { type DataStore, dataStoreOf } from './data-store'
import { reuse } from './reuse'

export interface RecordTarget {
  tableId: string
  id: string
}
interface Kept {
  room: Conversation
  count: number
}

/** Số dòng gần đây còn nhớ phần bình luận trên máy. */
const KEPT = 200
const prefixOf = (tableId: string) => `room/${tableId}/`
const keyOf = ({ tableId, id }: RecordTarget) => prefixOf(tableId) + id
const isGone = (error: unknown) => error instanceof ApiError && [403, 404].includes(error.status)

/** Đủ để vẽ các bình luận trong lúc chờ máy chủ mở phòng thật. */
const sketch = (record: RecordTarget, last: Message): Conversation =>
  upgraded({
    id: last.conversationId,
    kind: 'channel',
    title: '',
    agent: null,
    lastSeq: last.seq,
    lastReadSeq: last.seq,
    lastMessage: last,
    record: { tableId: record.tableId, id: record.id },
    createdAt: last.createdAt,
  } as Conversation)

/** Phần bình luận của các dòng. Mở trang của dòng là lấy sẵn, nên bấm sang bình luận là thấy ngay. */
export class RecordRooms {
  /** Số bình luận theo mã dòng. */
  readonly counts = createStore<Record<string, number>>(() => ({}))
  /** Số đang có đã tính tới tin thứ mấy. */
  private readonly counted = new Map<string, number>()
  private readonly looking = new Set<string>()

  constructor(
    private readonly engine: ChatEngine,
    private readonly data: DataStore,
  ) {
    data.onDrop = (tableId) => void this.drop(tableId)
  }

  known = (id: string) =>
    Object.values(this.engine.store.getState().rooms).find(({ record }) => record?.id === id)

  private async recall(target: RecordTarget) {
    const known = this.known(target.id)
    if (known) return known
    const key = keyOf(target)
    const [kept] = await this.data.recall<Kept>(key).catch(() => [])
    // Trong lúc đọc máy, máy chủ có thể đã trả lời.
    if (!kept || this.known(target.id)) return this.known(target.id)
    this.keep(upgraded(kept.room))
    this.setCount(target.id, this.counts.getState()[target.id] ?? kept.count)
    return this.known(target.id)
  }

  private keep(room: Conversation) {
    keepRoom(this.engine.store, reuse(this.engine.store.getState().rooms[room.id], room))
  }

  private setCount(id: string, count: number) {
    this.counts.setState({ [id]: count })
  }

  private remember(target: RecordTarget) {
    const room = this.known(target.id)
    // Bản vẽ tạm chưa có tên thì chưa đáng nhớ.
    if (!room?.title) return
    const kept: Kept = { room, count: this.counts.getState()[target.id] ?? 0 }
    this.data.remember(keyOf(target), kept)
    this.data.trim('room/', KEPT)
  }

  /** Vừa mở trang của một dòng: đếm bình luận và lấy sẵn trang mới nhất. */
  async look(target: RecordTarget) {
    const { id, tableId } = target
    if (this.looking.has(id)) return
    this.looking.add(id)
    try {
      const known = await this.recall(target)
      if (known) await this.engine.recall(known.id)
      const { items, count } = await dataApi.comments(tableId, id, PAGE)
      const last = items.at(-1)
      this.counted.set(id, last?.seq ?? 0)
      this.setCount(id, count)
      const room = this.known(id)
      if (last && (!room || room.lastSeq < last.seq)) {
        this.keep(room ? { ...room, lastSeq: last.seq, lastMessage: last } : sketch(target, last))
      }
      const roomId = room?.id ?? last?.conversationId
      if (roomId) await this.engine.warm(roomId, items)
      this.remember(target)
    } catch (error) {
      if (isGone(error)) await this.erase(target)
    } finally {
      this.looking.delete(id)
    }
    await this.recount(target)
  }

  /** Có bình luận mới thì đếm lại. */
  async recount(target: RecordTarget) {
    const { id, tableId } = target
    const seq = this.known(id)?.lastSeq
    const counted = this.counted.get(id)
    if (this.looking.has(id) || !seq || counted === undefined || counted >= seq) return
    this.counted.set(id, seq)
    try {
      this.setCount(id, (await dataApi.comments(tableId, id, 1)).count)
      this.remember(target)
    } catch {
      this.counted.set(id, counted)
    }
  }

  /** Mở phần bình luận: hiện bản đang có, rồi mới hỏi máy chủ. Trả về hàm để rời đi. */
  enter(target: RecordTarget, onError: (error: unknown) => void): () => void {
    let opened: string | undefined
    let current = true
    const open = async (id: string) => {
      if (!current || opened === id) return
      opened = id
      await this.engine.open(id)
    }
    const start = async () => {
      const known = await this.recall(target)
      // Mất quyền xem thì lần hỏi bên dưới cũng báo, nên không cần báo hai lần.
      if (known) void open(known.id).catch(() => {})
      try {
        const room = await dataApi.openComments(target.tableId, target.id)
        this.keep(room)
        this.remember(target)
        await open(room.id)
      } catch (error) {
        if (isGone(error)) await this.erase(target)
        else if (known) return
        throw error
      }
    }
    start().catch((error) => current && onError(error))
    return () => {
      current = false
      if (opened) this.engine.leave(opened)
    }
  }

  /** Không còn được xem dòng này. */
  private async erase(target: RecordTarget) {
    const known = await this.recall(target)
    this.data.discard(keyOf(target))
    this.counts.setState({ [target.id]: 0 })
    if (known) await this.eraseRoom(known.id)
  }

  private async eraseRoom(roomId: string) {
    this.engine.store.setState(({ rooms: { [roomId]: _, ...rooms } }) => ({ rooms }))
    await this.engine.erase(roomId)
  }

  private async drop(tableId: string) {
    const prefix = prefixOf(tableId)
    const kept = await this.data.recall<Kept>(prefix).catch(() => [])
    this.data.discard(prefix)
    const open = Object.values(this.engine.store.getState().rooms)
    const ids = [...kept.map(({ room }) => room), ...open]
      .filter(({ record }) => record?.tableId === tableId)
      .map(({ id }) => id)
    for (const id of new Set(ids)) await this.eraseRoom(id)
  }
}

const all = new WeakMap<ChatEngine, RecordRooms>()
export function recordRoomsOf(engine: ChatEngine): RecordRooms {
  const known = all.get(engine) ?? new RecordRooms(engine, dataStoreOf(engine))
  all.set(engine, known)
  return known
}
