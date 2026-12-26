import type { FieldType } from '@simple/contracts'
import { dataFields, type Tx } from '@simple/db'
import { eq, sql } from 'drizzle-orm'
import { AppError } from '../../kernel/errors'
import { ARRAY_TYPES, columnOf, isStored, type StoredField, storeOf } from './columns'
import { addColumn, roughCount } from './store'
import { requestSweep } from './sweep'
import { makeChoices, toField } from './tables.repo'
import { displayValue, loadDirectory, readValue, type StoredValue } from './values'

/** Đổi kiểu phải viết lại mọi dòng trong lúc giữ khóa, nên bảng lớn hơn mức này thì không nhận. */
const MAX_ROWS = 100_000
const BATCH = 5_000
const MAX_NEW_CHOICES = 100

async function* readColumn(tx: Tx, tableId: string, column: ReturnType<typeof columnOf>) {
  let after = 0
  while (true) {
    const { rows } = await tx.execute<{ id: string; seq: string; value: StoredValue }>(sql`
      select id, seq, ${column} as value from ${storeOf(tableId)}
      where seq > ${after} order by seq limit ${BATCH}`)
    const last = rows.at(-1)
    if (!last) return
    yield rows
    after = Number(last.seq)
  }
}

/** Đổi từ chữ sang lựa chọn thì các chữ đang có trở thành lựa chọn. */
async function choicesFrom(tx: Tx, field: StoredField, texts: ReadonlySet<string>) {
  if (texts.size > MAX_NEW_CHOICES) {
    throw new AppError(
      'bad_request',
      `Cột ${field.name} có ${texts.size} giá trị khác nhau, quá nhiều để làm lựa chọn`,
    )
  }
  const names = [...texts].map((name) => ({ name: name.slice(0, 80) }))
  const known = new Map(names.map((item) => [item.name.toLowerCase(), item]))
  const choices = makeChoices([...known.values()])
  await tx.update(dataFields).set({ options: { choices } }).where(eq(dataFields.id, field.id))
  return choices
}

/** Ảnh cũng là file, một ảnh cũng là nhiều ảnh. Chiều ngược lại có thể mất file nên không nhận. */
const canKeepFiles = (from: FieldType, to: FieldType) =>
  (from === 'image' && (to === 'images' || to === 'file')) || (from === 'images' && to === 'file')

async function switchFiles(tx: Tx, field: StoredField, type: FieldType) {
  await tx.update(dataFields).set({ type }).where(eq(dataFields.id, field.id))
  return { ...field, type }
}

/**
 * Đổi kiểu một cột: chép từng phần sang cột mới rồi mới thay. Giá trị không đổi được sẽ thành ô
 * trống, nên nếu có thì phải được người gọi đồng ý trước.
 */
export async function convertField(
  tx: Tx,
  field: StoredField,
  type: FieldType,
  acceptLoss: boolean,
): Promise<StoredField> {
  if (canKeepFiles(field.type, type)) return switchFiles(tx, field, type)
  if (!isStored(field.type) || !isStored(type) || !field.column) {
    throw new AppError('bad_request', 'Không đổi được giữa hai loại cột này. Hãy thêm một cột mới')
  }
  const { tableId } = field
  if ((await roughCount(tx, tableId)) > MAX_ROWS) {
    throw new AppError(
      'bad_request',
      `Bảng có hơn ${MAX_ROWS.toLocaleString('vi-VN')} dòng nên chưa đổi kiểu cột được`,
    )
  }
  const directory = await loadDirectory(tx)
  const texts = new Set<string>()
  if (type === 'select') {
    for await (const rows of readColumn(tx, tableId, columnOf(field))) {
      for (const { value } of rows) {
        const text = displayValue(field, value, directory).trim()
        if (text) texts.add(text)
      }
    }
  }
  const choices = type === 'select' ? await choicesFrom(tx, field, texts) : []
  const column = await addColumn(tx, tableId, type)
  const next: StoredField = { ...field, type, choices, due: false, column }
  let lost = 0
  for await (const rows of readColumn(tx, tableId, columnOf(field))) {
    const values = rows.map(({ value }) => {
      const text = displayValue(field, value, directory)
      const reading = readValue(next, type === 'select' ? text.slice(0, 80) : text, directory)
      if ('value' in reading) return reading.value
      lost += 1
      return null
    })
    await tx.execute(sql`
      update ${storeOf(tableId)} t set ${sql.identifier(column ?? '')} = v.value
      from unnest(${sql.param(rows.map(({ id }) => id))}::uuid[],
        ${sql.param(values)}::${sql.raw(ARRAY_TYPES[type])}) as v(id, value)
      where t.id = v.id`)
  }
  if (lost > 0 && !acceptLoss) {
    throw new AppError('conflict', `${lost} ô không đổi sang kiểu mới được và sẽ bị trống`)
  }
  const [row] = await tx
    .update(dataFields)
    .set({ type, column, options: type === 'select' ? { choices } : {} })
    .where(eq(dataFields.id, field.id))
    .returning()
  if (!row) throw new Error('Mất cột khi đổi kiểu')
  await tx.execute(sql`alter table ${storeOf(tableId)} drop column ${sql.identifier(field.column)}`)
  await requestSweep(tx, tableId)
  return toField(row)
}
