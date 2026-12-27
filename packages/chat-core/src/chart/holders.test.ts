import { expect, it } from 'vitest'
import { directoryOf, holderFinder, unseated } from './holders'
import { sampleChart } from './sample'

const me = { id: 'me', name: 'Minh', title: 'Giám đốc', avatar: null }
const people = { lan: { id: 'lan', name: 'Lan', title: '', avatar: 'anh-lan' } }

it('gom người và bot, bot không có trong danh bạ thì lấy tên máy chủ gửi kèm', () => {
  const directory = directoryOf(me, people, [])
  expect(directory.map(({ name }) => name)).toEqual(['Lan', 'Minh'])
  const holderOf = holderFinder(directory, [
    { id: 'bot', name: 'Bot kho', kind: 'bot' },
    { id: 'lan', name: 'Tên cũ', kind: 'person' },
  ])
  expect(holderOf('bot')?.name).toBe('Bot kho')
  expect(holderOf('lan')?.name).toBe('Lan')
  expect(holderOf(null)).toBeUndefined()
})

it('sơ đồ mẫu xếp người đang mở vào ghế cao nhất, còn lại chưa có ghế', () => {
  const { seats, departments } = sampleChart((key) => key, me.id)
  expect(departments).toHaveLength(5)
  expect(seats.find(({ holderId }) => holderId === me.id)?.lead).toBe(true)
  expect(unseated(directoryOf(me, people, []), seats).map(({ id }) => id)).toEqual(['lan'])
})
