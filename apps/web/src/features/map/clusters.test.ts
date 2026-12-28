import type { RecordPlace } from '@simple/contracts'
import { describe, expect, it } from 'vitest'
import { Clusters, type Dot, MAX_ZOOM } from './clusters'

const place = (id: string | null, lat: number, lng: number, count = 1): RecordPlace => ({
  id,
  title: id ?? '',
  lat,
  lng,
  count,
  tint: null,
})
const WORLD = { south: -90, west: -180, north: 90, east: 180 }
const total = (dots: readonly Dot[]) => dots.reduce((sum, { count }) => sum + count, 0)
const scattered = Array.from({ length: 3_000 }, (_, index) =>
  place(`${index}`, 8 + ((index * 7919) % 1_400) / 100, 102 + ((index * 104_729) % 700) / 100),
)

describe('gom cụm', () => {
  it('mức phóng nào cũng đủ số dòng, càng gần càng tách', () => {
    const clusters = new Clusters(scattered)
    let before = 0
    for (let zoom = 0; zoom <= MAX_ZOOM; zoom += 1) {
      const dots = clusters.within(WORLD, zoom)
      expect(total(dots)).toBe(scattered.length)
      expect(dots.length).toBeGreaterThanOrEqual(before)
      expect(new Set(dots.map(({ key }) => key)).size).toBe(dots.length)
      before = dots.length
    }
  })

  it('các dòng cùng một chỗ vẫn là một cụm ở mức gần nhất, và kê ra được', () => {
    const clusters = new Clusters([
      ...['a', 'b', 'c'].map((id) => place(id, 10.772109, 106.698278)),
      place('d', 10.8, 106.7),
    ])
    const dots = clusters.within(WORLD, MAX_ZOOM)
    const many = dots.find(({ count }) => count === 3)
    expect(dots).toHaveLength(2)
    if (!many) throw new Error('thiếu cụm')
    expect(
      clusters
        .leaves(many)
        .map(({ id }) => id)
        .sort(),
    ).toEqual(['a', 'b', 'c'])
    expect(clusters.boxOf(many)).toEqual({
      south: 10.772109,
      west: 106.698278,
      north: 10.772109,
      east: 106.698278,
    })
  })

  it('ô do máy chủ gom sẵn thì cộng đủ, và không giả làm một dòng', () => {
    const clusters = new Clusters([place(null, 10, 106, 500), place(null, 10.01, 106, 20)])
    expect(clusters.within(WORLD, 4)).toMatchObject([{ count: 520 }])
    const apart = clusters.within(WORLD, 18)
    expect(apart.map(({ count }) => count).sort()).toEqual([20, 500])
    expect(apart.every((dot) => dot.place === undefined)).toBe(true)
  })

  it('khung vắt qua đường đổi ngày thấy điểm ở cả hai bên', () => {
    const clusters = new Clusters([place('fiji', -17.7, 178.1), place('samoa', -13.8, -171.8)])
    const box = { south: -30, west: 170, north: 0, east: 195 }
    expect(
      clusters
        .within(box, 6)
        .map(({ key }) => key)
        .sort(),
    ).toEqual(['fiji', 'samoa'])
  })
})
