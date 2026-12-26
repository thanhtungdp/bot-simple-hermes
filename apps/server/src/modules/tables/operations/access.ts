import { BaseAccess, BaseSharing, Id } from '@simple/contracts'
import { agents, dataBaseAgents, dataBaseGroups, permissionGroups, type Tx } from '@simple/db'
import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { requireBase } from '../access'
import { announce } from '../announce'

async function readAccess(tx: Tx, baseId: string): Promise<BaseSharing> {
  const groups = await tx
    .select({
      id: permissionGroups.id,
      name: permissionGroups.name,
      isDefault: permissionGroups.isDefault,
      level: dataBaseGroups.level,
    })
    .from(permissionGroups)
    .leftJoin(
      dataBaseGroups,
      and(eq(dataBaseGroups.groupId, permissionGroups.id), eq(dataBaseGroups.baseId, baseId)),
    )
    .orderBy(desc(permissionGroups.isDefault), permissionGroups.name)
  const bots = await tx
    .select({ id: agents.id, name: agents.name, level: dataBaseAgents.level })
    .from(agents)
    .leftJoin(
      dataBaseAgents,
      and(eq(dataBaseAgents.agentId, agents.id), eq(dataBaseAgents.baseId, baseId)),
    )
    .orderBy(agents.name)
  return { groups, agents: bots }
}

// Hai thao tác này không mở qua MCP, để bot không tự cấp thêm quyền cho mình.

export const getBaseAccess = defineOperation({
  name: 'bases.getAccess',
  summary: 'Nhóm quyền và bot nào dùng được bộ dữ liệu',
  kind: 'query',
  input: z.object({ id: Id }),
  output: BaseSharing,
  permission: 'data.build',
  http: { method: 'GET', path: '/v1/bases/:id/access' },
  handler: async ({ tx, principal }, { id }) => {
    await requireBase(tx, principal, id, 'edit')
    return readAccess(tx, id)
  },
})

const FOREIGN_KEY = '23503'

export const setBaseAccess = defineOperation({
  name: 'bases.setAccess',
  summary: 'Đặt nhóm quyền và bot nào được xem hoặc sửa. Danh sách gửi lên thay cho danh sách cũ',
  kind: 'mutation',
  input: BaseAccess.partial().extend({ id: Id }),
  output: BaseSharing,
  permission: 'data.build',
  http: { method: 'PATCH', path: '/v1/bases/:id/access' },
  emits: ['table.changed'],
  handler: async (ctx, { id, groups, agents: bots }) => {
    const { tx } = ctx
    await requireBase(tx, ctx.principal, id, 'edit')
    try {
      if (groups) {
        await tx.delete(dataBaseGroups).where(eq(dataBaseGroups.baseId, id))
        const rows = new Map(groups.map((group) => [group.id, group.level]))
        if (rows.size > 0) {
          await tx
            .insert(dataBaseGroups)
            .values([...rows].map(([groupId, level]) => ({ baseId: id, groupId, level })))
        }
      }
      if (bots) {
        await tx.delete(dataBaseAgents).where(eq(dataBaseAgents.baseId, id))
        const rows = new Map(bots.map((agent) => [agent.id, agent.level]))
        if (rows.size > 0) {
          await tx
            .insert(dataBaseAgents)
            .values([...rows].map(([agentId, level]) => ({ baseId: id, agentId, level })))
        }
      }
    } catch (error) {
      const { code, cause } = error as { code?: string; cause?: { code?: string } }
      if ((cause?.code ?? code) !== FOREIGN_KEY) throw error
      throw new AppError('bad_request', 'Nhóm quyền hoặc bot không còn tồn tại')
    }
    await announce(ctx, { baseId: id }, 'updated')
    return readAccess(tx, id)
  },
})
