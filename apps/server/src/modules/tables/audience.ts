import type { View } from '@simple/contracts'
import { dataViewGroups, permissionGroups, type Tx } from '@simple/db'
import { eq, inArray } from 'drizzle-orm'
import type { Principal } from '../../kernel/principal'
import { groupsOf } from '../../platform/permissions'
import { EMPTY_VIEW, findViews, type LoadedTable } from './tables.repo'

type Opened = Pick<LoadedTable, 'id' | 'level' | 'partial' | 'fields' | 'all'>

/** Người dựng bảng thấy mọi cách xem, để còn sửa được phần chia sẻ. */
const managesViews = ({ permissions }: Principal, { level, partial, fields, all }: Opened) =>
  permissions.has('data.build') && level === 'edit' && !partial && fields.length === all.length

/**
 * Các cách xem mà bên gọi được thấy. Cách xem dành cho nhóm khác thì coi như không có. Không còn cái
 * nào thì đưa một lưới trống bộ lọc, để người vào được bảng vẫn mở được bảng.
 */
export async function viewsFor(tx: Tx, principal: Principal, table: Opened): Promise<View[]> {
  const views = await findViews(tx, table.id)
  const held = views.filter(({ limited }) => limited).map(({ id }) => id)
  if (held.length === 0) return views
  const rows = await tx
    .select({
      viewId: dataViewGroups.viewId,
      groupId: dataViewGroups.groupId,
      personId: permissionGroups.personId,
    })
    .from(dataViewGroups)
    .innerJoin(permissionGroups, eq(permissionGroups.id, dataViewGroups.groupId))
    .where(inArray(dataViewGroups.viewId, held))
  const all = views.map((view) => {
    const own = rows.filter(({ viewId }) => viewId === view.id)
    return {
      ...view,
      groupIds: own.flatMap(({ groupId, personId }) => (personId ? [] : [groupId])),
      userIds: own.flatMap(({ personId }) => personId ?? []),
    }
  })
  if (managesViews(principal, table)) return all
  const mine = new Set(
    principal.userId ? (await groupsOf(tx, principal.userId)).map(({ id }) => id) : [],
  )
  const seen = all.filter(
    ({ id, limited }) =>
      !limited || rows.some(({ viewId, groupId }) => viewId === id && mine.has(groupId)),
  )
  const [first] = all
  if (seen.length > 0 || !first) return seen
  return [{ ...first, name: 'Tất cả', type: 'grid', config: EMPTY_VIEW, groupIds: [], userIds: [] }]
}
