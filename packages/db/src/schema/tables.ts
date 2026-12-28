import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { agents } from './agents'
import { at, createdAt, id } from './columns'
import { permissionGroups } from './permissions'
import { users } from './users'

/** Icon và màu. Trống thì app tự chọn theo tên. */
const look = () => jsonb('look').$type<{ icon: string; color: string }>()

/**
 * Phần mô tả của mục Dữ liệu. Dòng của người dùng không nằm ở đây: mỗi bảng là một bảng thật trong
 * khu `data`, do module `tables` tạo và sửa.
 */
export const dataBases = pgTable('data_bases', {
  id: id(),
  name: text('name').notNull(),
  look: look(),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
  deletedAt: at('deleted_at'),
})

const level = () => text('level', { enum: ['read', 'edit'] }).notNull()
/** Nhãn nhạy cảm. Cột hoặc bảng gắn nhãn thì không ra ngoài qua một số đường, xem `sensitivity.ts`. */
const sensitivity = () =>
  text('sensitivity', { enum: ['normal', 'internal', 'secret'] })
    .notNull()
    .default('normal')
const baseId = () =>
  uuid('base_id')
    .notNull()
    .references(() => dataBases.id, { onDelete: 'cascade' })

export const dataBaseGroups = pgTable(
  'data_base_groups',
  {
    baseId: baseId(),
    groupId: uuid('group_id')
      .notNull()
      .references(() => permissionGroups.id, { onDelete: 'cascade' }),
    /** `none` là chỉ thấy những bảng được cấp riêng trong `data_table_rules`. */
    level: text('level', { enum: ['none', 'read', 'edit'] }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.baseId, t.groupId] }),
    index('data_base_groups_group_idx').on(t.groupId),
  ],
)

export const dataBaseAgents = pgTable(
  'data_base_agents',
  {
    baseId: baseId(),
    agentId: uuid('agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    level: level(),
    /** Bot này được đọc cả bảng và cột gắn nhãn Mật của bộ. */
    readsSecret: boolean('reads_secret').notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.baseId, t.agentId] }),
    index('data_base_agents_agent_idx').on(t.agentId),
  ],
)

export const dataTables = pgTable(
  'data_tables',
  {
    id: id(),
    baseId: baseId(),
    name: text('name').notNull(),
    look: look(),
    position: integer('position').notNull(),
    sensitivity: sensitivity(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    deletedAt: at('deleted_at'),
    /** Cột hoặc lựa chọn vừa bị bỏ, Worker cần dọn lại từng dòng. Xong thì trống. */
    sweepAt: at('sweep_at'),
  },
  (t) => [index('data_tables_base_idx').on(t.baseId)],
)

const tableId = () =>
  uuid('table_id')
    .notNull()
    .references(() => dataTables.id, { onDelete: 'cascade' })

export interface FieldOptions {
  choices?: { id: string; name: string; color: string; done: boolean }[]
  linkTableId?: string
  /** Cột liên kết: mỗi dòng chỉ nối tới một dòng. */
  single?: boolean
  due?: boolean
  /** Đơn vị của cột tiền. Cột công thức có thì là do người dùng chọn thay cho đơn vị tự suy ra. */
  currency?: string | null
  /** Cây công thức, trỏ tới cột bằng mã. */
  formula?: unknown
  auto?: { prefix: string; digits: number; start: number }
}

export const dataFields = pgTable(
  'data_fields',
  {
    id: id(),
    tableId: tableId(),
    name: text('name').notNull(),
    type: text('type').notNull(),
    /** Tên cột thật trong khu `data`. Đổi kiểu là đổi sang cột mới. Cột liên kết thì trống. */
    column: text('column'),
    options: jsonb('options').$type<FieldOptions>().notNull().default({}),
    position: integer('position').notNull(),
    sensitivity: sensitivity(),
    createdAt: createdAt(),
    deletedAt: at('deleted_at'),
  },
  (t) => [
    index('data_fields_table_idx').on(t.tableId),
    uniqueIndex('data_fields_name_key')
      .on(t.tableId, sql`lower(${t.name})`)
      .where(sql`${t.deletedAt} is null`),
  ],
)

/**
 * Nhóm này chỉ xem được những dòng có cột bằng một giá trị. Trống giá trị là chính người đang xem.
 * Không có dòng nào ở đây thì nhóm thấy mọi dòng của bảng. Xóa cột đang dùng phải bị chặn, nên khóa
 * ngoại tới cột cố ý không tự xóa theo.
 */
export const dataRowRules = pgTable(
  'data_row_rules',
  {
    tableId: tableId(),
    groupId: uuid('group_id')
      .notNull()
      .references(() => permissionGroups.id, { onDelete: 'cascade' }),
    fieldId: uuid('field_id')
      .notNull()
      .references(() => dataFields.id),
    value: uuid('value'),
  },
  (t) => [
    primaryKey({ columns: [t.tableId, t.groupId] }),
    index('data_row_rules_group_idx').on(t.groupId),
    index('data_row_rules_field_idx').on(t.fieldId),
  ],
)

/** Mức riêng của một nhóm ở một bảng, thay cho mức của cả bộ. Không có dòng nào thì theo bộ. */
export const dataTableRules = pgTable(
  'data_table_rules',
  {
    tableId: tableId(),
    groupId: uuid('group_id')
      .notNull()
      .references(() => permissionGroups.id, { onDelete: 'cascade' }),
    level: text('level', { enum: ['none', 'read', 'edit'] }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tableId, t.groupId] }),
    index('data_table_rules_group_idx').on(t.groupId),
  ],
)

/** Cột mà nhóm này không thấy, hoặc chỉ được xem. Không có dòng nào thì theo bảng. */
export const dataFieldRules = pgTable(
  'data_field_rules',
  {
    fieldId: uuid('field_id')
      .notNull()
      .references(() => dataFields.id, { onDelete: 'cascade' }),
    groupId: uuid('group_id')
      .notNull()
      .references(() => permissionGroups.id, { onDelete: 'cascade' }),
    level: text('level', { enum: ['none', 'read'] }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.fieldId, t.groupId] }),
    index('data_field_rules_group_idx').on(t.groupId),
  ],
)

export const dataViews = pgTable(
  'data_views',
  {
    id: id(),
    tableId: tableId(),
    name: text('name').notNull(),
    type: text('type').notNull(),
    config: jsonb('config').notNull(),
    position: integer('position').notNull(),
    /** Chỉ những nhóm trong `data_view_groups` thấy. Tách riêng để xóa nhóm không làm nó mở ra cho tất cả. */
    limited: boolean('limited').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index('data_views_table_idx').on(t.tableId)],
)

/** Những nhóm được thấy một cách xem đang giới hạn. */
export const dataViewGroups = pgTable(
  'data_view_groups',
  {
    viewId: uuid('view_id')
      .notNull()
      .references(() => dataViews.id, { onDelete: 'cascade' }),
    groupId: uuid('group_id')
      .notNull()
      .references(() => permissionGroups.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.viewId, t.groupId] }),
    index('data_view_groups_group_idx').on(t.groupId),
  ],
)

/** Các ô trên trang tổng quan của một bộ dữ liệu. */
export const dataWidgets = pgTable(
  'data_widgets',
  {
    id: id(),
    baseId: baseId(),
    tableId: tableId(),
    name: text('name').notNull(),
    type: text('type').notNull(),
    config: jsonb('config').notNull(),
    position: integer('position').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('data_widgets_base_idx').on(t.baseId),
    index('data_widgets_table_idx').on(t.tableId),
  ],
)

/** Biểu mẫu công khai: ai có đường dẫn thì điền được một dòng mới, và chỉ vậy. */
export const dataForms = pgTable(
  'data_forms',
  {
    id: id(),
    tableId: tableId(),
    /** Nằm trên đường dẫn. Giữ nguyên chữ để người quản lý chép lại được. */
    token: text('token').notNull().unique(),
    config: jsonb('config').notNull(),
    enabled: boolean('enabled').notNull().default(true),
    submissions: integer('submissions').notNull().default(0),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('data_forms_table_idx').on(t.tableId)],
)

/** Các dòng được nối với nhau. Tra được cả hai chiều. */
export const dataLinks = pgTable(
  'data_links',
  {
    fieldId: uuid('field_id')
      .notNull()
      .references(() => dataFields.id, { onDelete: 'cascade' }),
    fromId: uuid('from_id').notNull(),
    toId: uuid('to_id').notNull(),
    position: integer('position').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.fieldId, t.fromId, t.toId] }),
    index('data_links_to_idx').on(t.toId, t.fieldId),
  ],
)

/** Lịch sử từng dòng. `changes` giữ chữ đã hiện lúc đó, nên đổi tên lựa chọn không làm sai lịch sử. */
export const dataChanges = pgTable(
  'data_changes',
  {
    id: id(),
    tableId: tableId(),
    recordId: uuid('record_id').notNull(),
    action: text('action', { enum: ['created', 'updated', 'deleted', 'restored'] }).notNull(),
    actorKind: text('actor_kind', { enum: ['user', 'bot', 'system'] }).notNull(),
    actorId: uuid('actor_id'),
    actorName: text('actor_name').notNull(),
    /** Tên người đã nhờ bot làm việc này. */
    askedBy: text('asked_by'),
    changes: jsonb('changes')
      .$type<{ id?: string; field: string; from: string; to: string }[]>()
      .notNull(),
    /** Các dòng mà lần sửa này gỡ khỏi ô liên kết. Mối nối đã mất nên phải ghi lại ở đây. */
    unlinked: uuid('unlinked').array(),
    /** Số của giao dịch đã ghi, để máy người dùng hỏi "từ lần trước tới giờ đổi những gì". */
    tx: bigint('tx', { mode: 'bigint' }),
    createdAt: createdAt(),
  },
  (t) => [
    index('data_changes_record_idx').on(t.recordId, t.id),
    index('data_changes_tx_idx').on(t.tableId, t.tx).where(sql`${t.tx} is not null`),
  ],
)
