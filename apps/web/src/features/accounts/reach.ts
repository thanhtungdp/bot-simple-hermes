import type { Account, Agent, PermissionGroup } from '@simple/contracts'

export type Via = 'manages' | 'everyone' | 'group' | 'person'

export interface Reach {
  agent: Agent
  /** Nhờ đâu mà dùng được. Trống là chưa dùng được. */
  via: Via | null
  group?: string
}

/** Một người dùng được những bot nào và nhờ đâu, theo đúng cách máy chủ xét quyền. */
export function reachOf(
  account: Pick<Account, 'role' | 'groupIds' | 'agentIds'>,
  groups: PermissionGroup[],
  agents: Agent[],
): { allowed: boolean; bots: Reach[] } {
  const mine = groups.filter(({ id, isDefault }) => isDefault || account.groupIds.includes(id))
  const has = (name: PermissionGroup['permissions'][number]) =>
    account.role !== 'member' || mine.some(({ permissions }) => permissions.includes(name))
  const manages = has('agents.manage')
  const via = (agent: Agent): Omit<Reach, 'agent'> => {
    if (manages) return { via: 'manages' }
    if (agent.access === 'everyone') return { via: 'everyone' }
    const group = mine.find(({ agentIds }) => agentIds.includes(agent.id))
    if (group) return { via: 'group', group: group.name }
    return { via: account.agentIds.includes(agent.id) ? 'person' : null }
  }
  return {
    allowed: has('agents.use'),
    bots: agents.filter(({ enabled }) => enabled).map((agent) => ({ agent, ...via(agent) })),
  }
}

export const countBots = ({ allowed, bots }: ReturnType<typeof reachOf>) =>
  allowed ? bots.filter(({ via }) => via).length : 0
