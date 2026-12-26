import { expect, it } from 'vitest'
import { callablesOf, findCallables, putName, typedName } from './mentions'

const people = Array.from({ length: 120 }, (_, index) => ({
  id: `${index}`,
  name: `Người ${index}`,
}))
const room = { kind: 'channel' as const, agents: [] }
const names = (list: { name: string }[]) => list.map(({ name }) => name)

it('nhóm đông vẫn gọi được mọi người, trừ mình', () => {
  const callables = callablesOf(room, people, '0')
  expect(findCallables(callables, '')).toHaveLength(119)
  expect(names(findCallables(callables, 'nguoi 119'))).toEqual(['Người 119'])
})

it('tên có từ bắt đầu bằng chữ đang gõ đứng trước, không cần gõ dấu', () => {
  const callables = callablesOf(
    room,
    ['Hoàng Lan', 'An Bình', 'Lê Ân'].map((name) => ({ id: name, name })),
    'me',
  )
  expect(names(findCallables(callables, 'an'))).toEqual(['An Bình', 'Lê Ân', 'Hoàng Lan'])
})

it('chỉ nhận dấu @ ở đầu từ, và thay đúng phần đang gõ', () => {
  expect(typedName('a@b', 3)).toBeUndefined()
  expect(typedName('chào @la nhé', 8)).toBe('la')
  expect(putName('chào @la nhé', 8, 'la', 'Lan')).toEqual({ text: 'chào @Lan nhé', caret: 10 })
})
