import { randomUUID } from 'node:crypto'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { defineOperation } from '../src/kernel/operation'
import { createRegistry } from '../src/kernel/registry'
import { serializeError } from '../src/platform/logger'
import { createHarness, type Harness } from './harness'

let h: Harness
let token: string
beforeAll(async () => {
  h = await createHarness()
  token = (await h.createUser()).token
})
afterAll(() => h.close())

const audit = async (operation: string) =>
  (await h.call(token, 'GET', `/v1/audit?operation=${operation}`)).body.items

describe('nền backend', () => {
  it('một thao tác gọi qua API có nhật ký, cùng mã theo dõi với log', async () => {
    const traceId = randomUUID()
    const response = await h.call(
      token,
      'POST',
      '/v1/conversations',
      { title: 'Bí mật ABC' },
      { 'x-request-id': traceId },
    )
    expect(response.headers['x-request-id']).toBe(traceId)
    expect((await audit('chat.createConversation'))[0]).toMatchObject({ source: 'api', traceId })
    const line = h.lines.find((l) => l.includes(traceId))
    expect(line).toBeDefined()
    expect(h.lines.join('')).not.toContain('Bí mật ABC')
    expect(h.lines.join('')).not.toContain(token)
  })

  it('Idempotency-Key trả lại kết quả cũ, đổi nội dung thì báo lỗi', async () => {
    const headers = { 'idempotency-key': 'tao-1' }
    const create = (title: string) => h.call(token, 'POST', '/v1/conversations', { title }, headers)
    const [a, b] = await Promise.all([create('Một'), create('Một')])
    expect(a.body.id).toBe(b.body.id)
    expect((await create('Hai')).status).toBe(422)
  })

  it('bị từ chối vẫn ghi nhật ký', async () => {
    const member = await h.createUser('member')
    await h.call(member.token, 'POST', '/v1/webhooks', {})
    expect((await audit('webhooks.create'))[0]).toMatchObject({
      outcome: 'denied',
      userId: member.user.id,
    })
  })

  it('lỗi dữ liệu nêu rõ trường sai', async () => {
    const response = await h.call(token, 'POST', '/v1/conversations', { title: '' })
    expect(response.status).toBe(400)
    expect(response.body.error.issues[0].path).toBe('title')
  })

  it('lỗi cơ sở dữ liệu không kéo nội dung vào log', async () => {
    const error = await h.services.db
      .execute(sql`select ${'mật khẩu 123'}::int`)
      .catch((e: unknown) => e)
    const logged = JSON.stringify(serializeError(error))
    expect(logged).toContain('22P02')
    expect(logged).not.toContain('mật khẩu 123')
  })

  it('giới hạn số lần gọi theo từng khóa', async () => {
    const limited = await createHarness({ RATE_LIMIT_PER_MINUTE: '3' })
    const a = await limited.createUser()
    const b = await limited.createUser()
    const statuses = []
    for (let i = 0; i < 4; i++) {
      statuses.push((await limited.call(a.token, 'GET', '/v1/me')).status)
    }
    expect(statuses).toEqual([200, 200, 200, 429])
    expect((await limited.call(b.token, 'GET', '/v1/me')).status).toBe(200)
    await limited.close()
  })

  it('tài liệu OpenAPI có đủ mọi đường dẫn và trang xem mở được', async () => {
    const { body } = await h.call(undefined, 'GET', '/openapi.json')
    expect(body.paths['/v1/conversations/{conversationId}/messages'].post.operationId).toBe(
      'chat.sendMessage',
    )
    expect(Object.keys(body.webhooks)).toContain('message.created')
    const docs = await h.app.inject({ url: '/docs/' })
    expect(docs.statusCode).toBe(200)
  })
})

describe('kiểm tra khai báo', () => {
  const base = defineOperation({
    name: 'x.y',
    summary: '',
    kind: 'mutation',
    input: z.object({}),
    output: z.object({}),
    permission: 'approvals.decide',
    mcp: { expose: true },
    handler: async () => ({}),
  })

  it('không cho mở quyền duyệt qua MCP', () => {
    expect(() => createRegistry([base])).toThrow(/MCP/)
  })

  it('không cho trùng tên', () => {
    const op = { ...base, mcp: undefined }
    expect(() => createRegistry([op, op])).toThrow(/Trùng/)
  })
})
