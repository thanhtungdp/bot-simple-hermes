import type {
  Currency,
  DataLevel,
  Field,
  FieldType,
  Look,
  NewChoice,
  NewField,
  View,
} from '@simple/contracts'
import {
  AutoNumber,
  CHOICE_COLORS,
  type ChoiceColor,
  DEFAULT_CURRENCY,
  foldText,
  MAX_FIELDS,
} from '@simple/contracts'
import {
  dataBases,
  dataFields,
  dataTables,
  dataViews,
  type FieldOptions,
  type Tx,
  uuidv7,
} from '@simple/db'
import { and, asc, eq, inArray, isNull, max, sql } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { Principal } from '../../kernel/principal'
import { remembered } from '../../platform/structure'
import { type Need, requireTable } from './access'
import type { StoredField } from './columns'
import type { Node } from './formula/ast'
import { attachFormulas, readFieldRows } from './formula/load'
import { readFormula } from './formula/save'
import { addColumn, createStore } from './store'
import { isVeiled, NO_VEIL, type Veil } from './veil'

export type TableRow = typeof dataTables.$inferSelect
type FieldRow = typeof dataFields.$inferSelect

export const toField = (row: FieldRow): StoredField => ({
  id: row.id,
  tableId: row.tableId,
  name: row.name,
  type: row.type as FieldType,
  choices: (row.options.choices ?? []) as Field['choices'],
  linkTableId: row.options.linkTableId ?? null,
  single: row.options.single ?? false,
  due: row.options.due ?? false,
  currency: (row.options.currency as Currency) ?? (row.type === 'money' ? DEFAULT_CURRENCY : null),
  auto: row.options.auto ?? null,
  formula: null,
  position: row.position,
  locked: false,
  sensitivity: row.sensitivity,
  column: row.column,
  ...(row.type === 'formula' && { node: row.options.formula as Node }),
})

export const toView = (row: typeof dataViews.$inferSelect): View => ({
  id: row.id,
  tableId: row.tableId,
  name: row.name,
  type: row.type as View['type'],
  config: row.config as View['config'],
  position: row.position,
  limited: row.limited,
  groupIds: [],
  userIds: [],
})

export const readFields = readFieldRows(toField)

/** Bỏ phần chỉ máy chủ cần biết. */
export const publicField = ({
  column: _column,
  node: _node,
  compiled: _compiled,
  problem: _problem,
  uses: _uses,
  ...field
}: StoredField): Field => field

export async function findFields(tx: Tx, tableIds: readonly string[]): Promise<StoredField[]> {
  if (tableIds.length === 0) return []
  const fields = await remembered(tx, `fields ${[...tableIds].sort()}`, async () => {
    const rows = await tx
      .select()
      .from(dataFields)
      .where(and(inArray(dataFields.tableId, [...tableIds]), isNull(dataFields.deletedAt)))
      .orderBy(asc(dataFields.position), asc(dataFields.id))
    return attachFormulas(tx, readFields, rows.map(toField))
  })
  // Mỗi yêu cầu còn ghi thêm vào cột, như cột này có bị khóa không.
  return fields.map((field) => ({ ...field, formula: field.formula && { ...field.formula } }))
}

export const findViews = (tx: Tx, tableId: string): Promise<View[]> =>
  remembered(tx, `views ${tableId}`, async () =>
    (
      await tx
        .select()
        .from(dataViews)
        .where(eq(dataViews.tableId, tableId))
        .orderBy(asc(dataViews.position), asc(dataViews.id))
    ).map(toView),
  )

/**
 * Ghi dòng thì giữ khóa chung, sửa cột thì giữ khóa riêng. Nhờ vậy không ai ghi vào một cột đang
 * được đổi kiểu, còn nhiều người ghi dòng cùng lúc thì không phải chờ nhau.
 */
export const lockTable = (tx: Tx, tableId: string, mode: 'write' | 'alter') =>
  tx.execute(
    mode === 'alter'
      ? sql`select pg_advisory_xact_lock(hashtextextended(${tableId}, 727))`
      : sql`select pg_advisory_xact_lock_shared(hashtextextended(${tableId}, 727))`,
  )

export interface LoadedTable extends TableRow {
  level: DataLevel
  partial: boolean
  baseName: string
  /** Các cột bên gọi được xem. */
  fields: StoredField[]
  /** Mọi cột, kể cả cột bên gọi không được biết là có. Không đưa ra ngoài. */
  all: StoredField[]
  veil: Veil
  /** Cột đầu tiên, dùng làm tên của dòng. */
  primary: StoredField
}

/** Những bảng này, bảng nào đã xóa thì bỏ. */
export const openTableRows = (tx: Tx, ids: readonly string[]): Promise<TableRow[]> =>
  remembered(tx, `tables ${[...ids].sort()}`, () =>
    tx
      .select()
      .from(dataTables)
      .where(and(inArray(dataTables.id, [...ids]), isNull(dataTables.deletedAt))),
  )

/** Mở một bảng sau khi đã kiểm tra quyền trên bộ dữ liệu chứa nó. */
export async function loadTable(
  tx: Tx,
  principal: Principal,
  id: string,
  { need = 'read', lock }: { need?: Need; lock?: 'write' | 'alter' } = {},
): Promise<LoadedTable> {
  if (lock) await lockTable(tx, id, lock)
  const [row] = await openTableRows(tx, [id])
  if (!row) throw notFound('bảng')
  return withFields(tx, row, await requireTable(tx, principal, row, need))
}

async function withFields(
  tx: Tx,
  row: TableRow,
  { name, level, partial, veil }: Pick<LoadedTable, 'name' | 'level' | 'partial' | 'veil'>,
) {
  const all = await findFields(tx, [row.id])
  const [primary] = all
  if (!primary) throw new Error(`Bảng ${row.id} không có cột nào`)
  for (const field of all) field.locked = veil.fields.get(field.id) === 'read'
  // Cột đầu tiên là tên dòng, hiện ở mọi nơi nhắc tới dòng nên không che được.
  const fields = all.filter((field) => field === primary || !isVeiled(veil, field))
  return { ...row, level, partial, veil, baseName: name, fields, all, primary }
}

/** KHÔNG kiểm tra quyền. Chỉ dùng khi nơi gọi đã kiểm tra cách khác, như mã của biểu mẫu công khai. */
export async function loadTableUnchecked(tx: Tx, id: string): Promise<LoadedTable> {
  await lockTable(tx, id, 'write')
  const [found] = await tx
    .select({ table: dataTables, base: dataBases.name })
    .from(dataTables)
    .innerJoin(dataBases, eq(dataBases.id, dataTables.baseId))
    .where(and(eq(dataTables.id, id), isNull(dataTables.deletedAt), isNull(dataBases.deletedAt)))
  if (!found) throw notFound('bảng')
  return withFields(tx, found.table, {
    name: found.base,
    level: 'edit',
    partial: false,
    veil: NO_VEIL,
  })
}

/** Tìm cột theo mã hoặc theo tên, không phân biệt hoa thường và dấu khi chỉ có một cột khớp. */
export function findField(fields: readonly StoredField[], ref: string): StoredField {
  const exact = fields.find(({ id, name }) => id === ref || name === ref)
  if (exact) return exact
  const close = fields.filter(({ name }) => foldText(name) === foldText(ref))
  if (close.length === 1 && close[0]) return close[0]
  const names = fields.map(({ name }) => name).join(', ')
  throw new AppError('bad_request', `Không có cột "${ref}". Các cột đang có: ${names}`)
}

export const makeChoices = (choices: readonly NewChoice[], from = 0): Field['choices'] => {
  const seen = new Set<string>()
  for (const { name } of choices) {
    if (seen.has(foldText(name))) throw new AppError('bad_request', `Lựa chọn "${name}" bị trùng`)
    seen.add(foldText(name))
  }
  return choices.map(({ id, name, color, done }, index) => ({
    id: id ?? uuidv7(),
    name,
    color: color ?? (CHOICE_COLORS[(from + index + 1) % CHOICE_COLORS.length] as ChoiceColor),
    done: done ?? false,
  }))
}

/** Loại dùng làm tên dòng được. */
const PRIMARY_TYPES: readonly FieldType[] = ['text', 'number', 'date', 'phone', 'auto']

export function assertPrimary(type: FieldType) {
  if (PRIMARY_TYPES.includes(type)) return
  throw new AppError(
    'bad_request',
    'Cột đầu tiên phải là chữ, số, ngày, điện thoại hoặc số tự tăng',
  )
}

export async function assertFieldName(tx: Tx, tableId: string, name: string, except?: string) {
  const taken = (await findFields(tx, [tableId])).find(
    (field) => field.id !== except && field.name.toLowerCase() === name.toLowerCase(),
  )
  if (taken) throw new AppError('conflict', `Bảng đã có cột ${name}`)
}

/** Không nói rõ đơn vị thì theo cột tiền đang có trong bảng. */
export const usualCurrency = (fields: readonly StoredField[]) =>
  fields.find(({ type }) => type === 'money')?.currency ?? DEFAULT_CURRENCY

/** Phần riêng của từng loại cột. Bảng được liên kết phải là bảng mà người gọi xem được. */
async function optionsFor(tx: Tx, principal: Principal, tableId: string, field: NewField) {
  const options: FieldOptions = {}
  if (field.type === 'select') options.choices = makeChoices(field.choices ?? [])
  if (field.type === 'date') options.due = field.due ?? false
  if (field.type === 'money') {
    options.currency = field.currency ?? usualCurrency(await findFields(tx, [tableId]))
  }
  if (field.type === 'formula' && field.currency) options.currency = field.currency
  if (field.type === 'auto') options.auto = AutoNumber.parse(field.auto ?? {})
  if (field.type === 'formula') {
    if (!field.formula) throw new AppError('bad_request', 'Cột công thức cần một công thức')
    const table = { id: tableId, fields: await findFields(tx, [tableId]) }
    options.formula = await readFormula(tx, principal, table, field.formula)
  }
  if (field.type === 'link') {
    if (!field.linkTableId) throw new AppError('bad_request', 'Chọn bảng cần liên kết')
    options.linkTableId = (await loadTable(tx, principal, field.linkTableId)).id
    options.single = field.single ?? false
  }
  return options
}

export async function insertField(
  tx: Tx,
  principal: Principal,
  tableId: string,
  field: NewField,
): Promise<StoredField> {
  await assertFieldName(tx, tableId, field.name)
  const [last] = await tx
    .select({ position: max(dataFields.position) })
    .from(dataFields)
    .where(eq(dataFields.tableId, tableId))
  const position = (last?.position ?? -1) + 1
  if ((await findFields(tx, [tableId])).length >= MAX_FIELDS) {
    throw new AppError('bad_request', `Mỗi bảng có nhiều nhất ${MAX_FIELDS} cột`)
  }
  if (position === 0) assertPrimary(field.type)
  const options = await optionsFor(tx, principal, tableId, field)
  const column = await addColumn(tx, tableId, field.type)
  const [row] = await tx
    .insert(dataFields)
    .values({ tableId, name: field.name, type: field.type, column, options, position })
    .returning()
  if (!row) throw new Error('Không tạo được cột')
  return toField(row)
}

export const EMPTY_VIEW: View['config'] = {
  filter: { match: 'all', conditions: [] },
  sorts: [],
  hidden: [],
  widths: {},
}

export async function insertView(
  tx: Tx,
  values: { tableId: string; name: string; type?: View['type']; config?: View['config'] },
) {
  const [last] = await tx
    .select({ position: max(dataViews.position) })
    .from(dataViews)
    .where(eq(dataViews.tableId, values.tableId))
  const [row] = await tx
    .insert(dataViews)
    .values({ config: EMPTY_VIEW, type: 'grid', ...values, position: (last?.position ?? -1) + 1 })
    .returning()
  if (!row) throw new Error('Không tạo được cách xem')
  return toView(row)
}

export async function insertTable(
  tx: Tx,
  principal: Principal,
  values: {
    baseId: string
    name: string
    look?: Look | undefined
    viewName: string
    fields: readonly NewField[]
  },
): Promise<string> {
  const { baseId, name, look, fields, viewName } = values
  const [last] = await tx
    .select({ position: max(dataTables.position) })
    .from(dataTables)
    .where(eq(dataTables.baseId, baseId))
  const [row] = await tx
    .insert(dataTables)
    .values({
      baseId,
      name,
      look,
      position: (last?.position ?? -1) + 1,
      createdBy: principal.userId,
    })
    .returning({ id: dataTables.id })
  if (!row) throw new Error('Không tạo được bảng')
  await createStore(tx, row.id)
  for (const field of fields) await insertField(tx, principal, row.id, field)
  await insertView(tx, { tableId: row.id, name: viewName })
  return row.id
}

export const findTables = (tx: Tx, baseIds: readonly string[]) =>
  baseIds.length === 0
    ? Promise.resolve([] as TableRow[])
    : remembered(tx, `in ${[...baseIds].sort()}`, () =>
        tx
          .select()
          .from(dataTables)
          .where(and(inArray(dataTables.baseId, [...baseIds]), isNull(dataTables.deletedAt)))
          .orderBy(asc(dataTables.position), asc(dataTables.id)),
      )

export async function assertTableName(tx: Tx, baseId: string, name: string, except?: string) {
  const rows = await findTables(tx, [baseId])
  if (rows.some((row) => row.id !== except && foldText(row.name) === foldText(name))) {
    throw new AppError('conflict', `Đã có bảng tên ${name}`)
  }
}
