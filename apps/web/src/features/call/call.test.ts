import type { Message, Run } from '@simple/contracts'
import { expect, it } from 'vitest'
import { createChatStore } from '../../store/chat-store'
import { finalText, followReply } from './follow-reply'
import { pieces, readLive, sayLive } from './live-wire'
import { cutSentences, speakable } from './sentences'
import { SpeechGate } from './speech-gate'

it('đọc chữ, không đọc ký hiệu định dạng', () => {
  expect(speakable('## Báo giá\n- **Cửa cuốn** [xem](https://a.vn/x) 🎉')).toBe(
    'Báo giá Cửa cuốn xem',
  )
  expect(speakable('Xong.\n```js\nlet a = 1\n```\nHết')).toBe('Xong. Hết')
  expect(speakable('| Mẫu | Giá |\n|---|---|\n| A | 5 |')).toBe('Mẫu, Giá, A, 5')
})

it('cắt từng câu ngay khi bot viết xong câu đó', () => {
  const text = 'Dạ. Giá là 1.500.000 đồng một mét. Anh cần bao'
  const first = cutSentences(text, 0, false)
  expect(first.sentences).toEqual(['Dạ. Giá là 1.500.000 đồng một mét.'])
  expect(cutSentences(`${text} nhiêu?`, first.next, true).sentences).toEqual(['Anh cần bao nhiêu?'])
  expect(cutSentences('```\nĐây là khối mã chưa đóng. Còn nữa', 0, false).sentences).toEqual([])
  const long = cutSentences('chữ '.repeat(400), 0, true).sentences
  expect(long.every((sentence) => sentence.length <= 600)).toBe(true)
})

it('biết lúc nào nói xong, bỏ qua tiếng ồn đều và tiếng loa nhỏ', () => {
  const gate = new SpeechGate()
  const run = (level: number, ticks: number, botTalking = false) =>
    Array.from({ length: ticks }, () => gate.push(level, botTalking)).filter(Boolean)
  expect(run(0.004, 100)).toEqual([])
  expect(run(0.1, 10)).toEqual(['start'])
  expect(run(0.002, 10)).toEqual([])
  expect(run(0.1, 5)).toEqual([])
  expect(run(0.002, 20)).toEqual(['end'])
  expect(run(0.02, 20, true)).toEqual([])
  expect(run(0.2, 4, true)).toEqual([])
  expect(run(0.2, 4, true)).toEqual(['start'])
})

it('tin cuối bỏ câu nói lúc đang làm thì không đọc lại từ đầu', () => {
  const live = 'Để em xem kho. Còn 5 bộ ạ.'
  expect(finalText(live, 15, 'Còn 5 bộ ạ.')).toEqual({ text: live, from: 15 })
  expect(finalText('', 0, 'Xong')).toEqual({ text: 'Xong', from: 0 })
})

it('đọc câu trả lời theo lúc bot viết và nhận tin cuối đúng một lần', () => {
  const store = createChatStore()
  const run = { id: 'r', triggerMessageId: 'm', status: 'running', mergedInto: null } as Run
  const said: string[] = []
  let ended = 0
  followReply(
    store,
    { id: 'm', conversationId: 'c' },
    { onSentence: (text) => said.push(text), onRun: () => {}, onEnd: () => ended++ },
  )
  store.setState({ runs: { c: [run] } })
  store.setState({ live: { r: { start: 0, text: 'Còn hàng, anh nhé, năm bộ. Em' } } })
  expect(said).toEqual(['Còn hàng, anh nhé, năm bộ.'])
  const text = 'Còn hàng, anh nhé, năm bộ. Em giữ cho anh.'
  store.setState({ live: {}, messages: { c: [{ runId: 'r', text } as Message] } })
  store.setState({ typing: [] })
  expect(said).toEqual(['Còn hàng, anh nhé, năm bộ.', 'Em giữ cho anh.'])
  expect(ended).toBe(1)
})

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
