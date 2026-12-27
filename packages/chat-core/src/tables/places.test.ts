import type { Field, RecordPlaces, TableRecord } from '@simple/contracts'
import { boxAround } from '@simple/contracts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlaceFeed, placesLocally, widened } from './places'

const at = (lat: number, lng: number) => ({ lat, lng })

describe('khung bản đồ', () => {
  it('ôm hết các điểm, vắt qua đường đổi ngày khi như thế gọn hơn', () => {
    expect(boxAround([])).toBeNull()
    expect(boxAround([at(10, 106), at(21, 105)])).toEqual({
      south: 10,
      west: 105,
      north: 21,
      east: 106,
    })
    expect(boxAround([at(-17, 178), at(-13, -172)])).toEqual({
      south: -17,
      west: 178,
      north: -13,
      east: 188,
    })
    // Bắc Mỹ và châu Âu thì đi ngang Đại Tây Dương vẫn gần hơn.
    expect(boxAround([at(40, -74), at(48, 2)])).toMatchObject({ west: -74, east: 2 })
  })

  it('nới rộng và đưa kinh độ về đúng khoảng', () => {
    expect(widened({ south: 0, west: 100, north: 10, east: 110 })).toEqual({
      south: -5,
      west: 95,
      north: 15,
      east: 115,
    })
    expect(widened({ south: 0, west: 170, north: 10, east: 190 })).toMatchObject({
      west: 160,
      east: -160,
    })
    expect(widened({ south: -80, west: -170, north: 80, east: 170 })).toEqual({
      south: -90,
      west: -180,
      north: 90,
      east: 180,
    })
  })
})

const FIELDS = [
  { id: 'ten', type: 'text' },
  { id: 'cho', type: 'location' },
] as Field[]
const row = (id: string, cho: string | null) =>
  ({ id, fields: { ten: id, cho } }) as unknown as TableRecord

describe('các điểm của một cách xem', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())
  const question = {
    query: { filter: { match: 'all' as const, conditions: [] }, search: '' },
    field: 'cho',
  }
  const cells = (box: RecordPlaces['box']): RecordPlaces => ({ exact: false, box, places: [] })
  const look = (west: number, zoom = 8) => ({
    box: { south: 10, west, north: 12, east: west + 2 },
    zoom,
  })

  it('dựng từ các dòng trên máy, bỏ dòng chưa có vị trí', () => {
    const found = placesLocally([row('a', '10, 106'), row('b', null)], FIELDS, { field: 'cho' })
    expect(found?.places).toEqual([
      { id: 'a', title: 'a', lat: 10, lng: 106, count: 1, tint: null },
    ])
  })

  it('bảng lớn thì hỏi lại theo khung đang xem, kéo trong khung đã hỏi thì thôi', async () => {
    const whole = { south: 8, west: 102, north: 23, east: 109 }
    const places = vi
      .fn()
      .mockResolvedValueOnce(cells(whole))
      .mockResolvedValue(cells({ south: 1, west: 1, north: 1, east: 1 }))
    const feed = new PlaceFeed('t', { places }, () => {})
    feed.open(question)
    await vi.runAllTimersAsync()
    expect(places.mock.calls[0]?.[0]).not.toHaveProperty('box')
    feed.see(look(106))
    await vi.runAllTimersAsync()
    expect(places).toHaveBeenCalledTimes(2)
    expect(places.mock.calls[1]?.[0]).toMatchObject({ zoom: 8, box: { west: 105, east: 109 } })
    feed.see(look(106.5))
    await vi.runAllTimersAsync()
    expect(places).toHaveBeenCalledTimes(2)
    feed.see(look(106, 9))
    await vi.runAllTimersAsync()
    expect(places).toHaveBeenCalledTimes(3)
    // Nút xem toàn bộ vẫn biết khung của cả bảng.
    expect(feed.store.getState().box).toEqual(whole)
  })

  it('câu trả lời cũ về muộn không đè lên câu mới', async () => {
    const slow = (box: RecordPlaces['box'], wait: number) =>
      new Promise<RecordPlaces>((done) => setTimeout(() => done(cells(box)), wait))
    const old = { south: 1, west: 1, north: 2, east: 2 }
    const next = { south: 3, west: 3, north: 4, east: 4 }
    const places = vi
      .fn()
      .mockImplementationOnce(() => slow(old, 500))
      .mockImplementationOnce(() => slow(next, 10))
    const feed = new PlaceFeed('t', { places }, () => {})
    feed.open(question)
    await vi.advanceTimersByTimeAsync(20)
    feed.open({ ...question, query: { ...question.query, search: 'x' } })
    await vi.runAllTimersAsync()
    expect(feed.store.getState().box).toEqual(next)
  })
})
