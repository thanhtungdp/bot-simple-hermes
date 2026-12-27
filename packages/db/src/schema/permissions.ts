import { sql } from 'drizzle-orm'
import { boolean, index, pgTable, primaryKey, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { createdAt, id } from './columns'
import { users } from './users'

export const permissionGroups = pgTable(
  'permission_groups',
  {
    id: id(),
    name: text('name').notNull(),
    /** Áp dụng cho tất cả mọi người. Chỉ có một, do bản nâng cấp 0012 tạo sẵn. */
    isDefault: boolean('is_default').notNull().default(false),
    permissions: text('permissions').array().notNull(),
    /** Các bot giới hạn mà nhóm được dùng thêm. */
    agentIds: uuid('agent_ids').array().notNull().default([]),
    /**
     * Nhóm riêng của đúng một người, máy tự tạo khi chia sẻ dữ liệu cho người đó. Nhờ vậy quy tắc xem
     * dòng, bảng và cột chỉ có một cách tính. Không hiện ở mục Nhóm quyền và không cho quyền nào.
     */
    personId: uuid('person_id')
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('permission_groups_name_key').on(sql`lower(${t.name})`),
    uniqueIndex('permission_groups_default_key').on(t.isDefault).where(sql`${t.isDefault}`),
  ],
)

export const permissionGroupMembers = pgTable(
  'permission_group_members',
  {
    groupId: uuid('group_id')
      .notNull()
      .references(() => permissionGroups.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.groupId, t.userId] }),
    index('permission_group_members_user_idx').on(t.userId),
  ],
)
