import type { Account, Agent, PermissionGroup } from '@simple/contracts'
import { expect, it } from 'vitest'
import { PAGE_SIZE, viewAccounts } from './account-view'
import { countBots, reachOf } from './reach'

const account = (name: string, change: Partial<Account> = {}): Account => ({
  id: name,
  name,
  title: '',
  avatar: null,
  email: `${name.length}@simple.test`,
  phone: '',
  role: 'member',
  groupIds: [],
  agentIds: [],
  manageable: true,
  disabledAt: null,
  lastSeenAt: null,
  createdAt: '2026-12-24T00:00:00.000Z',
  ...change,
})
const view = { find: '', filter: 'all', sort: 'name', page: 0 } as const
const names = (rows: Account[]) => rows.map(({ name }) => name)

it('tìm không dấu, lọc, xếp theo tên gọi hoặc lần truy cập', () => {
  const all = [
    account('Trần Ánh', { groupIds: ['kho'] }),
    account('Lê Đức', { lastSeenAt: '2026-12-23T00:00:00.000Z' }),
    account('Phạm Bình', { role: 'admin', disabledAt: '2026-12-01T00:00:00.000Z' }),
  ]
  expect(names(viewAccounts(all, view).rows)).toEqual(['Trần Ánh', 'Phạm Bình', 'Lê Đức'])
  expect(names(viewAccounts(all, { ...view, sort: 'seen' }).rows)[0]).toBe('Lê Đức')
  expect(names(viewAccounts(all, { ...view, find: 'duc' }).rows)).toEqual(['Lê Đức'])
  expect(names(viewAccounts(all, { ...view, filter: 'kho' }).rows)).toEqual(['Trần Ánh'])
  expect(names(viewAccounts(all, { ...view, filter: 'disabled' }).rows)).toEqual(['Phạm Bình'])
})

it('chia trang, lọc còn ít thì về trang cuối có người', () => {
  const all = Array.from({ length: PAGE_SIZE + 5 }, (_, i) => account(`Người ${100 + i}`))
  expect(viewAccounts(all, { ...view, page: 1 }).rows).toHaveLength(5)
  expect(viewAccounts(all, { ...view, page: 9 })).toMatchObject({ page: 1, last: 1 })
  expect(viewAccounts([], view)).toMatchObject({ count: 0, page: 0, last: 0 })
})

it('nói đúng vì sao dùng được một bot', () => {
  const bot = (id: string, access: Agent['access'], enabled = true) =>
    ({ id, access, enabled }) as Agent
  const bots = [
    bot('mở', 'everyone'),
    bot('nhóm', 'restricted'),
    bot('riêng', 'restricted'),
    bot('kín', 'restricted'),
    bot('tắt', 'everyone', false),
  ]
  const group = (id: string, change: Partial<PermissionGroup>) =>
    ({
      id,
      name: id,
      isDefault: false,
      permissions: [],
      agentIds: [],
      ...change,
    }) as PermissionGroup
  const groups = [
    group('mọi người', { isDefault: true, permissions: ['agents.use'] }),
    group('kho', { agentIds: ['nhóm'] }),
  ]
  const an = account('An', { groupIds: ['kho'], agentIds: ['riêng'] })
  const reach = reachOf(an, groups, bots)
  expect(reach.bots.map(({ via }) => via)).toEqual(['everyone', 'group', 'person', null])
  expect(countBots(reach)).toBe(3)
  expect(countBots(reachOf(an, [], bots))).toBe(0)
  expect(countBots(reachOf(account('Sếp', { role: 'admin' }), [], bots))).toBe(4)
})
