import { describe, expect, it } from 'vitest'
import { GroupLines, nodesOf, toggleFold, UNFOLDED } from './group-lines'

const TREE = {
  levels: 2,
  groups: [
    { keys: ['a', 'x'], count: 2, values: [10] },
    { keys: ['a', null], count: 1, values: [null] },
    { keys: ['b', 'x'], count: 3, values: [0.1] },
    { keys: ['b', 'y'], count: 1, values: [0.2] },
  ],
}
const show = (lines: GroupLines) =>
  Array.from({ length: lines.count }, (_, line) => {
    const item = lines.at(line)
    return item && ('head' in item ? item.head.keys.join('/') : item.row)
  })
const A = JSON.stringify(['a'])
const BX = JSON.stringify(['b', 'x'])

describe('nhóm trong lưới', () => {
  it('chèn tiêu đề của từng tầng và cộng dồn từ tầng trong ra', () => {
    const lines = new GroupLines(TREE, UNFOLDED)
    expect(show(lines)).toEqual(['a', 'a/x', 0, 1, 'a/', 2, 'b', 'b/x', 3, 4, 5, 'b/y', 6])
    const [a, , , b] = nodesOf(TREE, UNFOLDED)
    expect(a).toMatchObject({ count: 3, values: [10], first: 0 })
    expect(b).toMatchObject({ count: 4, values: [0.3], first: 3 })
  })

  it('thu gọn thì giấu nhóm con và các dòng, tìm hàng của dòng vẫn đúng', () => {
    const lines = new GroupLines(TREE, toggleFold(toggleFold(UNFOLDED, A), BX))
    expect(show(lines)).toEqual(['a', 'b', 'b/x', 'b/y', 6])
    expect(lines.lineOf(1)).toBe(0)
    expect(lines.lineOf(4)).toBe(2)
    expect(lines.lineOf(6)).toBe(4)
    expect([0, 3, 6].map(lines.isShown)).toEqual([false, false, true])
    expect(show(new GroupLines(TREE, { all: true, except: [] }))).toEqual(['a', 'b'])
    expect(show(new GroupLines(TREE, { all: true, except: [A] }))).toEqual(['a', 'a/x', 'a/', 'b'])
  })

  it('chỉ tải các đoạn đang hiện, vùng chọn không vượt qua chỗ thu gọn', () => {
    const lines = new GroupLines(TREE, toggleFold(UNFOLDED, BX))
    expect(show(lines)).toEqual(['a', 'a/x', 0, 1, 'a/', 2, 'b', 'b/x', 'b/y', 6])
    expect(lines.spans(3, 9)).toEqual([
      [1, 2],
      [6, 6],
    ])
    expect(lines.runAt(1)).toEqual([0, 2])
    expect(lines.nearest(3, 1)).toBe(6)
    expect(lines.nearest(5, -1)).toBe(2)
    expect(new GroupLines(TREE, toggleFold(UNFOLDED, A)).nearest(2, -1)).toBeUndefined()
  })

  it('biết đang ở trong những nhóm nào', () => {
    const lines = new GroupLines(TREE, UNFOLDED)
    const at = (line: number) => lines.headsAt(line).map(({ keys }) => keys.join('/'))
    expect(at(0)).toEqual(['a'])
    expect(at(3)).toEqual(['a', 'a/x'])
    expect(at(6)).toEqual(['b'])
    expect(at(12)).toEqual(['b', 'b/y'])
  })

  it('hàng nghìn nhóm vẫn dựng nhanh', () => {
    const groups = Array.from({ length: 5_000 }, (_, i) => ({
      keys: [String(i)],
      count: 200,
      values: [],
    }))
    const started = performance.now()
    const lines = new GroupLines({ levels: 1, groups }, UNFOLDED)
    expect(lines.count).toBe(5_000 + 1_000_000)
    for (let i = 0; i < 1_000; i += 1) expect(lines.lineOf(i * 1_000)).toBe(i * 1_005 + 1)
    expect(performance.now() - started).toBeLessThan(500)
  })
})
