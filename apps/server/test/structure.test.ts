import { permissionGroups, sessions, users } from '@simple/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { STRUCTURE } from '../src/platform/structure'
import { createHarness, type Harness } from './harness'

let h: Harness
const ORIGIN = 'https://simple.test'

beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())

const versionNow = async () => {
  const { rows } = await h.services.db.execute<{ version: string }>(STRUCTURE)
  return rows[0]?.version
}
const get = async (cookie: string, url: string) => {
  const response = await h.app.inject({ method: 'GET', url, headers: { cookie } })
  return { status: response.statusCode, body: response.json() }
}
const post = async (cookie: string, url: string, payload: object) => {
  const response = await h.app.inject({
    method: 'POST',
    url,
    payload,
    headers: { cookie, origin: ORIGIN },
  })
  return { status: response.statusCode, body: response.json() }
}

describe('nhớ cấu trúc và phiên đăng nhập', () => {
  it('đổi mã khi quyền đổi, giao dịch bị hủy thì không', async () => {
    const { db } = h.services
    const before = await versionNow()
    const [group] = await db
      .insert(permissionGroups)
      .values({ name: 'Kho', permissions: [] })
      .returning()
    const after = await versionNow()
    expect(after).not.toBe(before)
    await db
      .transaction(async (tx) => {
        await tx
          .update(permissionGroups)
          .set({ name: 'Khác' })
          .where(eq(permissionGroups.id, group?.id ?? ''))
        throw new Error('hủy')
      })
      .catch(() => {})
    expect(await versionNow()).toBe(after)
  })

  it('dùng app bình thường thì mã giữ nguyên', async () => {
    const { user } = await h.createUser('member')
    const before = await versionNow()
    await h.services.db.update(users).set({ lastSeenAt: new Date() }).where(eq(users.id, user.id))
    expect(await versionNow()).toBe(before)
  })

  it('đăng xuất, khóa tài khoản và hạ vai trò có hiệu lực ngay ở yêu cầu sau', async () => {
    const { db } = h.services
    const cookie = await h.signIn('admin')
    const { body: me } = await get(cookie, '/v1/me')
    await get(cookie, '/v1/me')
    await db.update(users).set({ role: 'member' }).where(eq(users.id, me.id))
    expect((await get(cookie, '/v1/me')).body.role).toBe('member')
    expect((await get(cookie, '/v1/system')).status).toBe(403)
    await db.update(users).set({ disabledAt: new Date() }).where(eq(users.id, me.id))
    expect((await get(cookie, '/v1/me')).status).toBe(401)
    await db.update(users).set({ disabledAt: null }).where(eq(users.id, me.id))
    expect((await get(cookie, '/v1/me')).status).toBe(200)
    await db.delete(sessions).where(eq(sessions.userId, me.id))
    expect((await get(cookie, '/v1/me')).status).toBe(401)
  })

  it('sửa cột, đổi tên người và thu quyền thì lần đọc sau thấy ngay', async () => {
    const owner = await h.signIn('owner')
    const member = await h.signIn('member')
    const { body: base } = await post(owner, '/v1/bases', { name: 'Bán hàng' })
    const { body: table } = await post(owner, `/v1/bases/${base.id}/tables`, {
      name: 'Khách',
      fields: [{ name: 'Tên', type: 'text' }],
    })
    const query = () => post(member, `/v1/tables/${table.id}/query`, {})
    const title = async () => (await get(owner, `/v1/tables/${table.id}`)).body.fields.at(-1).name
    expect((await query()).status).toBe(404)
    const { body: me } = await get(member, '/v1/me')
    const share = (level: string) =>
      h.app.inject({
        method: 'POST',
        url: `/v1/bases/${base.id}/share`,
        payload: { userId: me.id, level },
        headers: { cookie: owner, origin: ORIGIN },
      })
    expect((await share('read')).statusCode).toBeLessThan(300)
    expect((await query()).status).toBe(200)
    expect((await share('none')).statusCode).toBeLessThan(300)
    expect((await query()).status).toBe(404)
    expect(await title()).toBe('Tên')
    await post(owner, `/v1/tables/${table.id}/fields`, { name: 'Ghi chú', type: 'text' })
    expect(await title()).toBe('Ghi chú')
  })
})
