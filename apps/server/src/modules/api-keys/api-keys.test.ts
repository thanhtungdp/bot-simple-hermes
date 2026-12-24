import { apiKeys, users } from '@simple/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'

let h: Harness
beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())

const me = (token?: string) => h.call(token, 'GET', '/v1/me')

describe('khóa API', () => {
  it('tạo, dùng rồi thu hồi', async () => {
    const { token } = await h.createUser()
    const created = await h.call(token, 'POST', '/v1/api-keys', {
      name: 'Phần mềm kế toán',
      permissions: ['chat.read'],
    })
    expect(created.status).toBe(200)
    expect((await me(created.body.token)).body.permissions).toEqual(['chat.read'])

    await h.call(token, 'DELETE', `/v1/api-keys/${created.body.key.id}`)
    expect((await me(created.body.token)).status).toBe(401)
  })

  it('không lưu khóa ở dạng đọc được và không trả lại khi liệt kê', async () => {
    const { token } = await h.createUser()
    const rows = await h.services.db.select().from(apiKeys)
    const secret = token.split('_').slice(2).join('_')
    expect(JSON.stringify(rows)).not.toContain(secret)
    const list = await h.call(token, 'GET', '/v1/api-keys')
    expect(JSON.stringify(list.body)).not.toMatch(/secretHash|secret_hash/)
  })

  it('từ chối khóa sai, khóa hết hạn và chủ khóa đã bị khóa', async () => {
    expect((await me()).status).toBe(401)
    const a = await h.createUser()
    expect((await me(`${a.token.slice(0, -4)}AAAA`)).status).toBe(401)
    await h.services.db
      .update(apiKeys)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(apiKeys.id, a.key.id))
    expect((await me(a.token)).status).toBe(401)

    const b = await h.createUser()
    await h.services.db.update(users).set({ disabledAt: new Date() }).where(eq(users.id, b.user.id))
    expect((await me(b.token)).status).toBe(401)
  })

  it('khóa của thành viên không có quyền quản trị dù được ghi trong khóa', async () => {
    const { token } = await h.createUser('member')
    expect((await h.call(token, 'GET', '/v1/api-keys')).status).toBe(403)
  })

  it('không cấp được quyền mà khóa đang gọi không có', async () => {
    const { token } = await h.createUser('owner', ['apiKeys.manage'])
    const response = await h.call(token, 'POST', '/v1/api-keys', {
      name: 'Leo quyền',
      permissions: ['audit.read'],
    })
    expect(response.status).toBe(403)
  })
})
