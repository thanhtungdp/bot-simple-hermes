import type { Tx } from '@simple/db'
import { sql } from 'drizzle-orm'
import { AppError } from '../../kernel/errors'
import { columnOf, type StoredField, storeOf } from './columns'
import type { LoadedTable } from './tables.repo'
import { displayValue, loadDirectory, type StoredValue } from './values'

const SHOWN = 3

/** Còn dòng đang nối nhiều dòng thì không khóa được, và nói rõ là dòng nào chứ không tự bỏ bớt. */
export async function assertSingle(
  tx: Tx,
  { id, primary }: Pick<LoadedTable, 'id' | 'primary'>,
  field: StoredField,
) {
  const { rows } = await tx.execute<{ title: StoredValue; total: string }>(sql`
    select ${columnOf(primary, 't.')} as title, count(*) over () as total
    from ${storeOf(id)} t
    join (
      select l.from_id from data_links l
      join ${storeOf(field.linkTableId ?? '')} r on r.id = l.to_id and r.deleted_at is null
      where l.field_id = ${field.id} group by l.from_id having count(*) > 1
    ) many on many.from_id = t.id
    where t.deleted_at is null order by t.seq limit ${SHOWN}`)
  if (rows.length === 0) return
  const directory = await loadDirectory(tx)
  const names = rows.map(({ title }) => displayValue(primary, title, directory) || 'Chưa đặt tên')
  throw new AppError(
    'bad_request',
    `Có ${rows[0]?.total} dòng đang chọn nhiều ở cột ${field.name}, ví dụ ${names.join(', ')}. ` +
      'Bỏ bớt còn một rồi bật lại',
  )
}
