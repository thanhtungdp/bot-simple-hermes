import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'

let h: Harness
beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())

describe('quản lý người dùng', () => {
  it('chỉ quản lý được người có vai trò thấp hơn mình', async () => {
    const owner = await h.createUser('owner')
    const admin = await h.createUser('admin')
    const other = await h.createUser('admin')
    const member = await h.createUser('member')
    const disable = async (who: string, id: string) =>
      (await h.call(who, 'POST', `/v1/accounts/${id}/disabled`, { disabled: true })).status
    const setRole = async (who: string, id: string, role: string) =>
      (await h.call(who, 'POST', `/v1/accounts/${id}/role`, { role })).status

    expect(await disable(admin.token, owner.user.id)).toBe(403)
    expect(await disable(admin.token, other.user.id)).toBe(403)
    expect(await disable(admin.token, admin.user.id)).toBe(403)
    expect(await disable(owner.token, owner.user.id)).toBe(403)
    expect(await disable(member.token, admin.user.id)).toBe(403)
    expect(await setRole(admin.token, member.user.id, 'admin')).toBe(403)
    expect(await setRole(owner.token, member.user.id, 'owner')).toBe(400)
    expect(await setRole(owner.token, member.user.id, 'admin')).toBe(200)
    expect(await setRole(owner.token, member.user.id, 'member')).toBe(200)
    expect((await h.call(admin.token, 'POST', '/v1/invites', { role: 'admin' })).status).toBe(403)

    expect(await disable(admin.token, member.user.id)).toBe(200)
    expect((await h.call(member.token, 'GET', '/v1/me')).status).toBe(401)
  })

  it('thành viên thấy tên đồng nghiệp nhưng không thấy email', async () => {
    const { token } = await h.createUser('member')
    const people = await h.call(token, 'GET', '/v1/users')
    expect(people.body.items.length).toBeGreaterThan(0)
    expect(JSON.stringify(people.body)).not.toContain('@')
    expect((await h.call(token, 'GET', '/v1/accounts')).status).toBe(403)
  })
})
