import { expect, it } from 'vitest'
import { pieces, readLive, sayLive } from './live-wire'

it('hiểu cả hai kiểu sự kiện của GPT-Live', () => {
  const read = (event: object) => readLive(JSON.stringify(event))
  expect(read({ type: 'session.delegation.created', delegation: { id: 'd' } })).toEqual({
    type: 'task',
    id: 'd',
  })
  expect(
    read({ type: 'delegation.created', item: { type: 'delegation', target: 'client', id: 'd' } }),
  ).toEqual({ type: 'task', id: 'd' })
  expect(read({ type: 'input_transcript.added', item: { text: 'chào' } })).toEqual({
    type: 'mine',
    text: 'chào',
  })
  expect(readLive('hỏng')).toBeNull()
  const parts = pieces('tiếng Việt '.repeat(100), 'frameless')
  expect(parts.every((part) => new TextEncoder().encode(part).length <= 500)).toBe(true)
  expect(parts.join('')).toBe('tiếng Việt '.repeat(100))
  expect(sayLive('standard', 'd', 'Xong')[0]).toMatchObject({ content: 'Xong', delegation_id: 'd' })
})
