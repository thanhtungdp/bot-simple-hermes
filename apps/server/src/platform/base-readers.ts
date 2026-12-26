import {
  conversations,
  type Db,
  dataBaseGroups,
  dataBases,
  dataTables,
  members,
  permissionGroupMembers,
  permissionGroups,
  type Tx,
  users,
} from '@simple/db'
import { and, eq, exists, isNull, or } from 'drizzle-orm'
import { seesRow } from './row-scope'

/** Điều kiện trên `users` và `data_bases` của câu truy vấn bên ngoài: người này xem được bộ này. */
export function readsBase(db: Db | Tx) {
  const byGroup = db
    .select({ id: dataBaseGroups.groupId })
    .from(dataBaseGroups)
    .innerJoin(permissionGroups, eq(permissionGroups.id, dataBaseGroups.groupId))
    .leftJoin(permissionGroupMembers, eq(permissionGroupMembers.groupId, permissionGroups.id))
    .where(
      and(
        eq(dataBaseGroups.baseId, dataBases.id),
        or(eq(permissionGroups.isDefault, true), eq(permissionGroupMembers.userId, users.id)),
      ),
    )
  return and(
    isNull(users.disabledAt),
    isNull(dataBases.deletedAt),
    or(
      eq(users.role, 'owner'),
      eq(users.role, 'admin'),
      eq(dataBases.createdBy, users.id),
      exists(byGroup),
    ),
  )
}

/**
 * Điều kiện trên `members` của câu truy vấn bên ngoài. Phần bình luận của một dòng chỉ mở cho người
 * còn xem được dòng đó, nên thu quyền là có hiệu lực ngay dù họ từng ở trong đó.
 */
export const stillInside = (db: Db | Tx) =>
  or(
    eq(members.hidden, false),
    exists(
      db
        .select({ id: conversations.id })
        .from(conversations)
        .innerJoin(dataTables, eq(dataTables.id, conversations.tableId))
        .innerJoin(dataBases, eq(dataBases.id, dataTables.baseId))
        .innerJoin(users, eq(users.id, members.userId))
        .where(
          and(
            eq(conversations.id, members.conversationId),
            isNull(dataTables.deletedAt),
            readsBase(db),
            seesRow(users.id, conversations.tableId, conversations.recordId),
          ),
        ),
    ),
  )
