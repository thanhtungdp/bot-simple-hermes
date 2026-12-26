import type { Account, Agent, Me, PermissionGroup } from '@simple/contracts'
import { agentServers, agents, permissionGroupMembers, permissionGroups } from '@simple/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'

type Someone = Awaited<ReturnType<Harness['createUser']>>
let h: Harness
let owner: Someone
let mai: Someone

beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())
beforeEach(async () => {
  await h.services.db.delete(permissionGroups).where(eq(permissionGroups.isDefault, false))
  await h.services.db
    .update(permissionGroups)
    .set({ permissions: ['channels.create', 'agents.use'] })
  owner = await h.createUser('owner')
  mai = await h.createUser('member')
})

const groups = async (): Promise<PermissionGroup[]> =>
  (await h.call(owner.token, 'GET', '/v1/permission-groups')).body.items
const permissions = async ({ token }: Someone) =>
  ((await h.call(token, 'GET', '/v1/me')).body as Me).permissions
const create = (
  who: Someone,
  permissions: string[],
  agentIds: string[] = [],
  name = 'Trưởng phòng',
) => h.call(who.token, 'POST', '/v1/permission-groups', { name, permissions, agentIds })
const assign = (who: Someone, whom: Someone, groupIds: string[]) =>
  h.call(who.token, 'POST', `/v1/accounts/${whom.user.id}/groups`, { groupIds })

async function restrictedBot(): Promise<Agent['id']> {
  const { db } = h.services
  const [server] = await db
    .insert(agentServers)
    .values({ kind: 'hermes-api', name: 'Máy', baseUrl: 'http://127.0.0.1:1', credential: '' })
    .returning()
  const [bot] = await db
    .insert(agents)
    .values({
      serverId: server?.id ?? '',
      name: 'Bot Lương',
      color: '#FF9A4D',
      shape: 'round',
      access: 'restricted',
    })
    .returning()
  return bot?.id ?? ''
}

it('quyền được cộng từ các nhóm, có hiệu lực ngay, và mất khi xóa nhóm', async () => {
  expect(await permissions(mai)).toEqual([
    'chat.read',
    'chat.write',
    'channels.create',
    'agents.use',
    'data.read',
    'data.write',
  ])
  const { body } = await create(owner, ['approvals.decide'])
  const { body: account } = await assign(owner, mai, [body.id])
  expect((account as Account).groupIds).toEqual([body.id])
  expect(await permissions(mai)).toContain('approvals.decide')
  expect((await create(owner, [], [], 'TRƯỞNG PHÒNG')).status).toBe(409)
  await h.call(owner.token, 'DELETE', `/v1/permission-groups/${body.id}`)
  expect(await permissions(mai)).not.toContain('approvals.decide')
})

it('nhóm mặc định tắt được việc tạo kênh và dùng bot, nhưng không xóa được', async () => {
  const [everyone] = await groups()
  const path = `/v1/permission-groups/${everyone?.id}`
  await h.call(owner.token, 'PATCH', path, { permissions: [] })
  expect((await h.call(mai.token, 'POST', '/v1/conversations', { title: 'Kho' })).status).toBe(403)
  expect((await h.call(mai.token, 'GET', '/v1/agents')).body.items).toEqual([])
  expect((await h.call(owner.token, 'POST', '/v1/conversations', { title: 'Kho' })).status).toBe(
    200,
  )
  expect((await h.call(owner.token, 'DELETE', path)).status).toBe(400)
})

it('nhóm mở thêm bot giới hạn, và xem thử ra đúng quyền của người đó', async () => {
  const botId = await restrictedBot()
  const seen = async () =>
    (await h.call(mai.token, 'GET', '/v1/agents')).body.items.map(({ id }: Agent) => id)
  expect(await seen()).not.toContain(botId)
  const { body } = await create(owner, [], [botId])
  await assign(owner, mai, [body.id])
  expect(await seen()).toContain(botId)
  const access = await h.call(owner.token, 'GET', `/v1/accounts/${mai.user.id}/access`)
  expect(access.body.permissions).toEqual(await permissions(mai))
  expect(access.body.agentIds).toContain(botId)
})

it('không ai tự nâng quyền hoặc cấp thứ mình không có', async () => {
  const strong = await create(owner, ['agents.manage'], [], 'Kỹ thuật')
  const people = await create(owner, ['users.manage'], [], 'Nhân sự')
  await assign(owner, mai, [people.body.id])
  const tuan = await h.createUser('member')

  expect((await assign(mai, tuan, [strong.body.id])).status).toBe(403)
  expect((await assign(mai, mai, [people.body.id])).status).toBe(403)
  expect((await assign(mai, owner, [])).status).toBe(403)
  expect((await create(mai, ['agents.manage'], [], 'Lách')).status).toBe(403)
  expect((await create(mai, [], [await restrictedBot()], 'Lách')).status).toBe(403)
  const path = `/v1/permission-groups/${strong.body.id}`
  expect((await h.call(mai.token, 'PATCH', path, { permissions: [] })).status).toBe(403)
  expect((await h.call(mai.token, 'DELETE', path)).status).toBe(403)

  // Phần mình có thì quản lý được, trên người thấp hơn mình.
  expect((await assign(mai, tuan, [people.body.id])).status).toBe(200)
  expect((await assign(mai, tuan, [])).status).toBe(403)
  const { body } = await h.call(mai.token, 'GET', '/v1/accounts')
  const manageable = (id: string) =>
    (body.items as Account[]).find((account) => account.id === id)?.manageable
  expect([manageable(owner.user.id), manageable(mai.user.id), manageable(tuan.user.id)]).toEqual([
    false,
    false,
    false,
  ])
})

it('cấp riêng một bot cho một người, và nhật ký ghi rõ ai làm với ai', async () => {
  const botId = await restrictedBot()
  const path = `/v1/accounts/${mai.user.id}/agents`
  const seen = async () =>
    (await h.call(mai.token, 'GET', '/v1/agents')).body.items.map(({ id }: Agent) => id)
  const grant = await h.call(owner.token, 'POST', path, { agentId: botId, allowed: true })
  expect(grant.body.agentIds).toEqual([botId])
  expect(await seen()).toContain(botId)
  await h.call(owner.token, 'POST', path, { agentId: botId, allowed: false })
  expect(await seen()).not.toContain(botId)
  expect((await h.call(mai.token, 'POST', path, { agentId: botId, allowed: true })).status).toBe(
    403,
  )

  await h.services.db.update(agents).set({ access: 'everyone' }).where(eq(agents.id, botId))
  const open = await h.call(owner.token, 'POST', path, { agentId: botId, allowed: false })
  expect(open.status).toBe(400)

  const log = await h.call(owner.token, 'GET', `/v1/audit?area=admin&userId=${owner.user.id}`)
  expect(log.body.items[0]).toMatchObject({
    operation: 'groups.setAgentForAccount',
    userName: owner.user.name,
    targetName: mai.user.name,
  })
})

it('chọn nhiều người vào nhóm một lần, không đụng được người ngang cấp', async () => {
  const an = await h.createUser('member')
  const { body } = await create(owner, ['approvals.decide'])
  const path = `/v1/permission-groups/${body.id}/members`
  const set = (who: Someone, people: Someone[]) =>
    h.call(who.token, 'POST', path, { userIds: people.map(({ user }) => user.id) })
  expect((await set(owner, [mai, an])).status).toBe(200)
  expect(await permissions(an)).toContain('approvals.decide')
  expect((await set(owner, [an])).status).toBe(200)
  expect(await permissions(mai)).not.toContain('approvals.decide')
  expect((await set(owner, [an, owner])).status).toBe(403)
  expect((await set(an, [])).status).toBe(403)
  const [everyone] = await groups()
  const all = await h.call(owner.token, 'POST', `/v1/permission-groups/${everyone?.id}/members`, {
    userIds: [],
  })
  expect(all.status).toBe(400)
})

it('nhóm riêng của một người, do chia sẻ dữ liệu tạo ra, không hiện và không mất khi đổi nhóm', async () => {
  const { db } = h.services
  const [solo] = await db
    .insert(permissionGroups)
    .values({ name: `person:${mai.user.id}`, permissions: [], personId: mai.user.id })
    .returning()
  const groupId = solo?.id ?? ''
  await db.insert(permissionGroupMembers).values({ groupId, userId: mai.user.id })
  expect((await groups()).map(({ id }) => id)).not.toContain(groupId)

  const { body } = await create(owner, [])
  const { body: account } = await assign(owner, mai, [body.id])
  expect((account as Account).groupIds).toEqual([body.id])
  const held = await db
    .select()
    .from(permissionGroupMembers)
    .where(eq(permissionGroupMembers.userId, mai.user.id))
  expect(held.map((row) => row.groupId)).toContain(groupId)
  expect((await assign(owner, mai, [groupId])).status).toBe(404)
})
