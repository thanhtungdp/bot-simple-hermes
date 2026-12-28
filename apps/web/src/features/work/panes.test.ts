import { expect, it } from 'vitest'
import {
  addBeside,
  firstShown,
  type Panes,
  type Spot,
  spotKey,
  swap,
  visit,
  without,
} from './panes'

const spot = (topicId: string): Spot => ({ conversationId: 'bot', topicId, fresh: false })
const fresh: Spot = { conversationId: 'bot', topicId: null, fresh: true }
const open = (active: string | null, ...ids: string[]): Panes => ({ spots: ids.map(spot), active })
const look = ({ spots, active }: Panes) => [spots.map(spotKey).join(' '), active]

it('bấm một thread thì thay khung đang chọn, đang mở sẵn thì chuyển sang khung đó', () => {
  expect(look(visit(open(null), spot('a')))).toEqual(['a', 'a'])
  expect(look(visit(open('b', 'a', 'b', 'c'), spot('d')))).toEqual(['a d c', 'd'])
  expect(look(visit(open('b', 'a', 'b', 'c'), spot('a')))).toEqual(['a b c', 'a'])
})

it('mở cạnh nhau thì thêm khung, hết chỗ thì bỏ khung cũ nhất mà không đụng khung đang chọn', () => {
  expect(look(addBeside(open('a', 'a'), spot('b'), 3))).toEqual(['a b', 'b'])
  expect(look(addBeside(open('a', 'a', 'b', 'c'), spot('d'), 3))).toEqual(['a c d', 'd'])
  expect(look(addBeside(open('a', 'a', 'b', 'c'), spot('d'), 2))).toEqual(['a d', 'd'])
  expect(look(addBeside(open('a', 'a', 'b'), spot('b'), 3))).toEqual(['a b', 'b'])
})

it('đóng khung đang chọn thì chuyển sang khung kế bên', () => {
  expect(look(without(open('b', 'a', 'b', 'c'), 'b'))).toEqual(['a c', 'c'])
  expect(look(without(open('c', 'a', 'b', 'c'), 'c'))).toEqual(['a b', 'b'])
  expect(look(without(open('a', 'a', 'b'), 'b'))).toEqual(['a', 'a'])
})

it('gửi việc đầu tiên thì thread mới thế chỗ ô soạn', () => {
  const before = { spots: [spot('a'), fresh], active: 'a' }
  expect(look(swap(before, 'new:bot', spot('b')))).toEqual(['a b', 'a'])
})

it('không đủ chỗ thì khung đang chọn luôn hiện, và bấm qua lại không làm các khung xê dịch', () => {
  const at = (active: string, room: number, from: number) =>
    firstShown(open(active, 'a', 'b', 'c'), room, from)
  expect(at('c', 2, 0)).toBe(1)
  expect(at('b', 2, 1)).toBe(1)
  expect(at('b', 2, 0)).toBe(0)
  expect(at('a', 1, 2)).toBe(0)
  expect(at('a', 3, 1)).toBe(0)
})
