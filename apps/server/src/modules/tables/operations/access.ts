import { BaseAccess, BaseSharing, GroupLimits, Id, RowRule } from '@simple/contracts'
import {
  agents,
  dataBaseAgents,
  dataBaseGroups,
  dataFieldRules,
  dataFields,
  dataRowRules,
  dataTableRules,
  dataTables,
  permissionGroups,
  type Tx,
  users,
} from '@simple/db'
import { and, asc, desc, eq, isNotNull, isNull, or } from 'drizzle-orm'
import { z } from 'zod'
import { AppError, notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { requireBase } from '../access'
import { announce } from '../announce'
import { dropStrayRules, saveLimits } from '../limits'
import { saveRules } from '../row-rules'
import { findFields, findTables } from '../tables.repo'

export async function readAccess(tx: Tx, baseId: string): Promise<BaseSharing> {
  const groups = await tx
    .select({
      id: permissionGroups.id,
      name: permissionGroups.name,
      isDefault: permissionGroups.isDefault,
      personId: permissionGroups.personId,
      person: users.name,
      level: dataBaseGroups.level,
    })
    .from(permissionGroups)
    .leftJoin(
      dataBaseGroups,
      and(eq(dataBaseGroups.groupId, permissionGroups.id), eq(dataBaseGroups.baseId, baseId)),
    )
    .leftJoin(users, eq(users.id, permissionGroups.personId))
    .where(or(isNull(permissionGroups.personId), isNotNull(dataBaseGroups.level)))
    .orderBy(
      desc(permissionGroups.isDefault),
      desc(isNull(permissionGroups.personId)),
      asc(permissionGroups.name),
    )
  const bots = await tx
    .select({
      id: agents.id,
      name: agents.name,
      level: dataBaseAgents.level,
      secret: dataBaseAgents.readsSecret,
    })
    .from(agents)
    .leftJoin(
      dataBaseAgents,
      and(eq(dataBaseAgents.agentId, agents.id), eq(dataBaseAgents.baseId, baseId)),
    )
    .orderBy(agents.name)
  const rules = await tx
    .select({ groupId: dataRowRules.groupId, rule: dataRowRules })
    .from(dataRowRules)
    .innerJoin(dataTables, eq(dataTables.id, dataRowRules.tableId))
    .where(and(eq(dataTables.baseId, baseId), isNull(dataTables.deletedAt)))
  const inBase = and(eq(dataTables.baseId, baseId), isNull(dataTables.deletedAt))
  const tableLimits = await tx
    .select({ limit: dataTableRules })
    .from(dataTableRules)
    .innerJoin(dataTables, eq(dataTables.id, dataTableRules.tableId))
    .where(inBase)
  const fieldLimits = await tx
    .select({ limit: dataFieldRules })
    .from(dataFieldRules)
    .innerJoin(dataFields, eq(dataFields.id, dataFieldRules.fieldId))
    .innerJoin(dataTables, eq(dataTables.id, dataFields.tableId))
    .where(and(inBase, isNull(dataFields.deletedAt)))
  return {
    groups: groups.map(({ person, ...group }) => ({
      ...group,
      name: person ?? group.name,
      limits: {
        tables: tableLimits.flatMap(({ limit: { groupId, tableId, level } }) =>
          groupId === group.id ? [{ tableId, level }] : [],
        ),
        fields: fieldLimits.flatMap(({ limit: { groupId, fieldId, level } }) =>
          groupId === group.id ? [{ fieldId, level }] : [],
        ),
      },
      rules: rules.flatMap(({ groupId, rule: { tableId, fieldId, value } }) =>
        groupId === group.id ? [{ tableId, fieldId, value }] : [],
      ),
    })),
    agents: bots.map((bot) => ({ ...bot, secret: bot.secret ?? false })),
  }
}

// Các thao tác này không mở qua MCP, để bot không tự cấp thêm quyền cho mình.

export const getBaseAccess = defineOperation({
  name: 'bases.getAccess',
  summary: 'Nhóm quyền và bot nào dùng được bộ dữ liệu',
  kind: 'query',
  input: z.object({ id: Id }),
  output: BaseSharing,
  permission: 'data.build',
  http: { method: 'GET', path: '/v1/bases/:id/access' },
  handler: async ({ tx, principal }, { id }) => {
    await requireBase(tx, principal, id, 'build')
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
    await requireBase(tx, ctx.principal, id, 'build')
    try {
      if (groups) {
        await tx.delete(dataBaseGroups).where(eq(dataBaseGroups.baseId, id))
        const rows = new Map(groups.map((group) => [group.id, group.level]))
        if (rows.size > 0) {
          await tx
            .insert(dataBaseGroups)
            .values([...rows].map(([groupId, level]) => ({ baseId: id, groupId, level })))
        }
        await dropStrayRules(tx, id)
      }
      if (bots) {
        await tx.delete(dataBaseAgents).where(eq(dataBaseAgents.baseId, id))
        const rows = new Map(bots.map((agent) => [agent.id, agent]))
        if (rows.size > 0) {
          await tx.insert(dataBaseAgents).values(
            [...rows].map(([agentId, { level, secret }]) => ({
              baseId: id,
              agentId,
              level,
              readsSecret: secret,
            })),
          )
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

async function assertGroup(tx: Tx, id: string) {
  const [group] = await tx
    .select({ id: permissionGroups.id })
    .from(permissionGroups)
    .where(eq(permissionGroups.id, id))
  if (!group) throw notFound('nhóm quyền')
}

export const setGroupLimits = defineOperation({
  name: 'bases.setLimits',
  summary:
    'Đặt mức riêng của một nhóm ở từng bảng, từng cột: không thấy, chỉ xem, hoặc sửa. Danh sách ' +
    'gửi lên thay cho danh sách cũ. Ở nhiều nhóm thì theo nhóm được nhiều nhất',
  kind: 'mutation',
  input: GroupLimits.extend({ id: Id, groupId: Id }),
  output: BaseSharing,
  permission: 'data.build',
  http: { method: 'PATCH', path: '/v1/bases/:id/groups/:groupId/limits' },
  emits: ['table.changed'],
  handler: async (ctx, { id, groupId, tables, fields }) => {
    const { tx } = ctx
    await requireBase(tx, ctx.principal, id, 'build')
    await assertGroup(tx, groupId)
    await saveLimits(tx, { baseId: id, groupId }, { tables, fields })
    await announce(ctx, { baseId: id }, 'updated')
    return readAccess(tx, id)
  },
})

export const setRowRules = defineOperation({
  name: 'bases.setRowRules',
  summary:
    'Đặt nhóm này thấy những dòng nào ở từng bảng. Danh sách gửi lên thay cho danh sách cũ, bảng ' +
    'không có quy tắc thì thấy mọi dòng. Ở nhiều nhóm thì thấy phần gộp lại',
  kind: 'mutation',
  input: z.object({ id: Id, groupId: Id, rules: z.array(RowRule).max(100) }),
  output: BaseSharing,
  permission: 'data.build',
  http: { method: 'PATCH', path: '/v1/bases/:id/groups/:groupId/rules' },
  emits: ['table.changed'],
  handler: async (ctx, { id, groupId, rules }) => {
    const { tx } = ctx
    await requireBase(tx, ctx.principal, id, 'build')
    await assertGroup(tx, groupId)
    const tableIds = (await findTables(tx, [id])).map((table) => table.id)
    const fields = await findFields(tx, tableIds)
    const fieldsOf = new Map(
      tableIds.map((tableId) => [tableId, fields.filter((field) => field.tableId === tableId)]),
    )
    await saveRules(tx, groupId, fieldsOf, rules)
    await announce(ctx, { baseId: id }, 'updated')
    return readAccess(tx, id)
  },
})
