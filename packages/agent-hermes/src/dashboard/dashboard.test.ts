import { text } from 'node:stream/consumers'
import type { AgentEndpoint, AgentEvent, InputFile } from '@simple/agent-core'
import { beforeEach, expect, it } from 'vitest'
import { hermesAdapter } from '.'
import { SEND_FILES_NOTE } from './media'
import { MOCK_LOGIN, type MockDashboard, startMockDashboard } from './mock-dashboard'

let hermes: MockDashboard
let endpoint: AgentEndpoint
let saved: string[]

beforeEach(async () => {
  hermes = await startMockDashboard()
  saved = []
  endpoint = {
    baseUrl: hermes.url,
    profile: null,
    credential: await hermesAdapter.login(hermes.url, MOCK_LOGIN),
    saveCredential: async (next) => void saved.push(next),
  }
  return () => hermes.close()
})

const start = (idempotencyKey = 'k1', files: InputFile[] = [], previous: string | null = null) =>
  hermesAdapter.start(endpoint, {
    idempotencyKey,
    sessionId: 'phong-1',
    memoryScope: '',
    input: 'Làm báo giá',
    files,
    previous,
  })

function follow(externalId: string) {
  const events: AgentEvent[] = []
  const done = (async () => {
    const stream = hermesAdapter.events(endpoint, externalId, new AbortController().signal)
    for await (const event of stream) events.push(event)
    return events
  })()
  return { events, done }
}

const complete = (text: string) => hermes.emit('message.complete', { text, outcome: 'completed' })

it('sai mật khẩu báo rõ, và thứ được giữ lại không chứa mật khẩu', async () => {
  const wrong = hermesAdapter.login(hermes.url, { ...MOCK_LOGIN, password: 'sai' })
  await expect(wrong).rejects.toMatchObject({ code: 'unauthorized' })
  expect(endpoint.credential).not.toContain(MOCK_LOGIN.password)
})

it('liệt kê các profile, bot mặc định có mã rỗng', async () => {
  expect((await hermesAdapter.check(endpoint)).profiles).toEqual([
    { id: null, name: 'default', model: 'm1' },
    { id: 'bao-gia', name: 'Báo giá', model: null },
  ])
})

it('chạy từ đầu tới cuối, bỏ qua sự kiện của lượt khác', async () => {
  const run = follow((await start()).externalId)
  await hermes.called('prompt.receipt')
  hermes.emit('message.delta', { text: 'của lượt khác' }, 'a0')
  hermes.emit('tool.start', { tool_id: 't1', name: 'terminal', context: 'ls' })
  hermes.emit('tool.complete', { tool_id: 't1', is_error: false })
  hermes.emit('message.delta', { text: 'Xong' })
  complete('Xong')
  expect(await run.done).toEqual([
    { type: 'step', externalId: 't1', status: 'running', label: 'terminal', detail: 'ls' },
    { type: 'step', externalId: 't1', status: 'done' },
    { type: 'text', delta: 'Xong' },
    { type: 'finished', outcome: { status: 'completed', text: 'Xong', files: [] } },
  ])
})

it('giao lại cùng mã thì vẫn là lượt cũ', async () => {
  const [first, second] = [await start(), await start()]
  expect(second).toEqual(first)
  expect(hermes.submissions.size).toBe(1)
})

it('đứt kết nối thì đọc tiếp, không mất và không lặp', async () => {
  const run = follow((await start()).externalId)
  await hermes.called('prompt.receipt')
  hermes.emit('message.delta', { text: 'Một ' })
  await expect.poll(() => run.events.length).toBe(1)
  hermes.dropSockets()
  hermes.emit('message.delta', { text: 'hai' })
  complete('Một hai')
  expect((await run.done).map((e) => (e.type === 'text' ? e.delta : e.type))).toEqual([
    'Một ',
    'hai',
    'finished',
  ])
})

it('Hermes khởi động lại sau khi xong việc thì lấy kết quả từ biên nhận', async () => {
  const { externalId } = await start()
  hermes.state.epoch = 'dot-2'
  hermes.state.receipt = {
    status: 'terminal',
    outcome: 'completed',
    result: { final_response: 'Đã xong' },
  }
  expect(await follow(externalId).done).toEqual([
    { type: 'finished', outcome: { status: 'completed', text: 'Đã xong', files: [] } },
  ])
})

it('Hermes tắt giữa chừng thì báo lỗi và mở khóa cho tin sau', async () => {
  const { externalId } = await start()
  hermes.state.receipt = { status: 'unknown', outcome: null, result: undefined }
  const [event] = await follow(externalId).done
  expect(event).toMatchObject({ type: 'finished', outcome: { status: 'failed' } })
  expect(await hermes.called('prompt.resolve_unknown')).toMatchObject({
    admission_id: 'a1',
    execution_generation: 7,
  })
})

it('nối lại vẫn thấy yêu cầu đang chờ duyệt, và trả lời đúng yêu cầu đó', async () => {
  endpoint.profile = 'bao-gia'
  const { externalId } = await start()
  hermes.state.prompts = [
    { kind: 'approval', prompt_id: 'x1', execution_generation: 3, command: 'rm cu.txt' },
  ]
  const run = follow(externalId)
  await expect.poll(() => run.events.length).toBe(1)
  const [event] = run.events
  if (event?.type !== 'prompt') throw new Error('Thiếu yêu cầu duyệt')
  await hermesAdapter.respond(endpoint, externalId, event.prompt, 'once')
  expect(await hermes.called('approval.respond')).toEqual({
    session_id: 'p1',
    execution_generation: 3,
    prompt_id: 'x1',
    choice: 'once',
    profile: 'bao-gia',
  })
  complete('ok')
  await run.done
})

it('dừng đúng lượt đang chạy', async () => {
  await hermesAdapter.stop(endpoint, (await start()).externalId)
  expect(await hermes.called('prompt.cancel')).toEqual({ session_id: 'p1', admission_id: 'a1' })
})

it('Hermes gia hạn phiên thì lưu bản mới', async () => {
  hermes.state.renewSession = true
  await hermesAdapter.check(endpoint)
  expect(saved.at(-1)).toContain('"rt":{"value":"2"')
})

it('phiên hết hạn thì báo cần kết nối lại, không thử mãi', async () => {
  const { externalId } = await start()
  endpoint.credential = '{}'
  await expect(follow(externalId).done).rejects.toMatchObject({ code: 'unauthorized' })
})

it('gửi ảnh cho mô hình nhìn, file khác thành tham chiếu trong tin', async () => {
  const file = (name: string, mime: string): InputFile => ({
    name,
    mime,
    size: 3,
    read: async () => Buffer.from('abc'),
  })
  await start('k1', [file('a.png', 'image/png'), file('gia.xlsx', 'application/x')])
  expect(await hermes.called('image.attach_bytes')).toMatchObject({
    session_id: 'p1',
    content_base64: 'YWJj',
  })
  expect(await hermes.called('file.attach')).toMatchObject({
    name: 'gia.xlsx',
    data_url: 'data:application/x;base64,YWJj',
  })
  expect(await hermes.called('prompt.submit')).toMatchObject({
    text: `Làm báo giá\n[a.png]\n@file:attachments/gia.xlsx\n${SEND_FILES_NOTE}`,
    surface: 'desktop',
  })
})

it('nhận file bot gửi, che đường dẫn khỏi chữ đang hiện', async () => {
  const { externalId } = await start()
  const run = follow(externalId)
  await hermes.called('prompt.receipt')
  hermes.emit('message.delta', { text: 'Đây ạ\nMEDIA:/tmp/bao' })
  hermes.emit('message.delta', { text: ' gia.csv' })
  complete('Đây ạ\nMEDIA:/tmp/bao gia.csv')
  expect(await run.done).toEqual([
    { type: 'text', delta: 'Đây ạ\n' },
    {
      type: 'finished',
      outcome: { status: 'completed', text: 'Đây ạ', files: ['/tmp/bao gia.csv'] },
    },
  ])
  const file = await hermesAdapter.readFile(endpoint, externalId, '/tmp/bao gia.csv')
  expect(file).toMatchObject({ name: 'bao gia.csv', mime: 'text/csv', size: undefined })
  expect(await text(file.body)).toBe('Mẫu,Giá')
  const missing = hermesAdapter.readFile(endpoint, externalId, '/tmp/khac')
  await expect(missing).rejects.toMatchObject({ code: 'rejected' })
})

it('tin sau nối tiếp phiên cũ, phiên đã mất thì mở phiên mới', async () => {
  const { externalId } = await start()
  hermes.calls.length = 0
  await start('k2', [], externalId)
  expect(hermes.calls.some((call) => call.method === 'session.create')).toBe(false)

  await start('k3', [], externalId.replace('"p1"', '"mat"'))
  expect(await hermes.called('session.create')).toMatchObject({ request_id: 'k3' })
})

it('chen lời vào lượt đang chạy, và báo khi lượt đó đã xong', async () => {
  const { externalId } = await start()
  expect(await hermesAdapter.steer?.(endpoint, externalId, 'thêm VAT')).toBe(true)
  expect(await hermes.called('session.steer')).toMatchObject({ session_id: 'p1', text: 'thêm VAT' })
  hermes.state.steer = 'rejected'
  expect(await hermesAdapter.steer?.(endpoint, externalId, 'nữa')).toBe(false)
})

it('bật tắt skill và hỏi nhanh một câu', async () => {
  const { skills, ask } = hermesAdapter
  await skills?.set(endpoint, 'web', true)
  expect(await skills?.list(endpoint)).toMatchObject([
    { name: 'excel', category: 'office', enabled: true },
    { name: 'web', category: null, enabled: true },
  ])
  expect(await ask?.(endpoint, { instructions: 'Dịch', input: 'hi' })).toBe('[hi]')
})

const counted = (input: number, output: number, cost: number | null = null) => ({
  model: 'm1',
  input_tokens: input,
  output_tokens: output,
  cache_read_tokens: 100,
  estimated_cost_usd: cost,
})
const used = (externalId: string) => hermesAdapter.usage?.(endpoint, externalId)

it('tính riêng số token của từng lượt, từ số đếm cộng dồn của phiên', async () => {
  const first = await start('k1')
  hermes.state.counted = counted(10, 5)
  expect(await used(first.externalId)).toEqual({
    model: 'm1',
    inputTokens: 110,
    cachedTokens: 100,
    outputTokens: 5,
    costUsd: null,
  })
  const second = await start('k2', [], first.externalId)
  hermes.state.counted = counted(30, 15, 0.5)
  expect(await used(second.externalId)).toMatchObject({
    inputTokens: 20,
    cachedTokens: 0,
    outputTokens: 10,
    costUsd: 0.5,
  })
  // Hermes chuyển sang phiên rút gọn, số đếm chạy lại từ đầu.
  hermes.state.counted = counted(3, 2)
  expect(await used(second.externalId)).toMatchObject({ inputTokens: 103, outputTokens: 2 })
})

it('lượt giao từ bản cũ không có số đếm thì không bịa ra', async () => {
  const { before, ...old } = JSON.parse((await start()).externalId)
  expect(before).toBeDefined()
  hermes.state.counted = counted(10, 5)
  expect(await used(JSON.stringify(old))).toBeNull()
})

it('địa chỉ tự nhập: đổi mô hình được, còn rời đi thì báo trước là sẽ mất', async () => {
  hermes.state.model = { provider: 'custom', model: 'c1' }
  const set = (provider: string, model: string, confirmed = false) =>
    hermesAdapter.models?.set(endpoint, { provider, model, confirmed })
  expect(await set('custom', 'c2')).toBeNull()
  expect(hermes.state.model.model).toBe('c2')
  expect(await set('nha-a', 'm1')).toContain('hermes model')
  expect(hermes.state.model.model).toBe('c2')
  expect(await set('nha-a', 'm1', true)).toBeNull()
  expect(hermes.state.model.model).toBe('m1')
})
