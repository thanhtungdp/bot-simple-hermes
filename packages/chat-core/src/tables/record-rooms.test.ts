import 'fake-indexeddb/auto'
import type { Message } from '@simple/contracts'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api'
import { createChatStore } from '../chat-store'
import { ChatEngine } from '../engine'
import { createServer, ME, ROOM } from '../fake-server'
import { openLocalDb } from '../idb'
import { NetworkError } from '../transport'
import { dataApi } from './api'
import { dataStoreOf } from './data-store'
import { recordRoomsOf } from './record-rooms'

const target = { tableId: 't1', id: 'r1' }
const wait = (check: () => void) => vi.waitFor(check, { interval: 5 })

/** Một dòng có sẵn bình luận trên máy chủ, và app mở lại được nhiều lần trên cùng một máy. */
function setup(...texts: string[]) {
  const server = createServer()
  for (const text of texts) server.post(text)
  const disk = crypto.randomUUID()
  const reply = <T>(value: () => T) => {
    if (server.state.offline) throw new NetworkError('network')
    return value()
  }
  const comments = vi
    .spyOn(dataApi, 'comments')
    .mockImplementation(async (_t, _id, limit) =>
      reply(() => ({ items: server.messages.slice(-limit), count: server.messages.length })),
    )
  const open = vi.spyOn(dataApi, 'openComments').mockImplementation(async () => {
    const { items } = await server.api.conversations()
    return { ...(items[0] as (typeof items)[0]), title: 'DH-77', record: target }
  })
  const launch = async (version = '1') => {
    const engine = new ChatEngine(
      { ...server.api, members: async () => ({ items: [] }) } as never,
      await openLocalDb(disk),
      createChatStore(),
      ME,
      () => {},
    )
    await dataStoreOf(engine).hydrate(version)
    const rooms = recordRoomsOf(engine)
    const shown = () => engine.store.getState().messages[ROOM]?.map(({ text }: Message) => text)
    return { engine, rooms, shown }
  }
  return { server, comments, open, launch }
}
afterEach(() => vi.restoreAllMocks())

describe('bình luận của một dòng', () => {
  it('mở trang của dòng là có sẵn bình luận, chưa cần mở phần bình luận', async () => {
    const { launch, open } = setup('một', 'hai')
    const { rooms, shown, engine } = await launch()
    await rooms.look(target)
    expect(shown()).toEqual(['một', 'hai'])
    expect(rooms.known('r1')?.id).toBe(ROOM)
    expect(rooms.counts.getState()).toEqual({ r1: 2 })
    expect(engine.store.getState().tails[ROOM]).toBeDefined()
    expect(open).not.toHaveBeenCalled()
  })

  it('chưa ai bình luận thì không tạo phòng, mở ra là thấy trống ngay', async () => {
    const { launch, open } = setup()
    const { rooms, engine } = await launch()
    await rooms.look(target)
    expect(rooms.known('r1')).toBeUndefined()
    expect(open).not.toHaveBeenCalled()
    const leave = rooms.enter(target, () => {})
    await wait(() => expect(engine.store.getState().tails[ROOM]?.start).toBe(true))
    leave()
  })

  it('rời đi rồi quay lại, hoặc mở lại app khi mất mạng, vẫn thấy ngay', async () => {
    const { server, launch } = setup('một')
    const first = await launch()
    const leave = first.rooms.enter(target, () => {})
    await wait(() => expect(first.shown()).toEqual(['một']))
    await wait(() => expect(first.rooms.known('r1')?.title).toBe('DH-77'))
    leave()
    expect(first.shown()).toEqual(['một'])

    // Lúc không ở đó có thêm tin: quay lại thì tin mới nối vào, không tải lại từ đầu.
    server.post('hai')
    await first.rooms.look(target)
    expect(first.shown()).toEqual(['một', 'hai'])
    expect(first.rooms.counts.getState().r1).toBe(2)

    server.state.offline = true
    const again = await launch()
    const error = vi.fn()
    again.rooms.enter(target, error)
    await wait(() => expect(again.shown()).toEqual(['một', 'hai']))
    expect(error).not.toHaveBeenCalled()
    expect(again.rooms.counts.getState().r1).toBe(2)
  })

  it('không còn quyền xem thì xóa sạch, cả trên máy', async () => {
    const { server, comments, open, launch } = setup('một')
    const first = await launch()
    first.rooms.enter(target, () => {})()
    await wait(() => expect(first.rooms.known('r1')?.title).toBe('DH-77'))
    await first.rooms.look(target)
    const gone = new ApiError(404, 'not_found', 'không còn')
    comments.mockRejectedValue(gone)
    open.mockRejectedValue(gone)
    const error = vi.fn()
    first.rooms.enter(target, error)
    await wait(() => expect(error).toHaveBeenCalledWith(gone))
    expect(first.shown()).toBeUndefined()

    server.state.offline = true
    const again = await launch()
    await again.rooms.look(target)
    expect(again.rooms.known('r1')).toBeUndefined()
  })

  it('bảng không còn được xem thì bỏ luôn bình luận của các dòng', async () => {
    const { launch } = setup('một')
    const { engine, rooms, shown } = await launch()
    await rooms.look(target)
    dataStoreOf(engine).forget('t1')
    await wait(() => expect(shown()).toBeUndefined())
    expect(rooms.known('r1')).toBeUndefined()
  })

  it('có bình luận mới lúc đang xem thì số đếm tăng', async () => {
    const { server, launch } = setup('một')
    const { engine, rooms } = await launch()
    await rooms.look(target)
    engine.receive({ type: 'message', message: server.post('hai'), aside: true })
    await rooms.recount(target)
    expect(rooms.counts.getState().r1).toBe(2)
  })
})
