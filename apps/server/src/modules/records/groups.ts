import {
  isFileType,
  kindOf,
  MAX_GROUPS_SHOWN,
  type RecordGroups,
  type RecordGroupsQuery,
} from '@simple/contracts'
import type { Tx } from '@simple/db'
import { type SQL, sql } from 'drizzle-orm'
import { AppError } from '../../kernel/errors'
import type { Principal } from '../../kernel/principal'
import { columnOf, displayValue, findField, isStored, sortKey } from '../tables'
import { rankOf, sortField } from './filters'
import { liftOf } from './heavy'
import { resolveScope } from './records.repo'
import { cached } from './summary'

const at = (name: string, index: number) => sql.raw(`${name}${index}`)

/**
 * Cây nhóm của lưới. Các nhóm nằm đúng thứ tự mà các dòng nằm khi sắp xếp theo cùng những cột đó, nên
 * cộng dồn số dòng là biết nhóm bắt đầu từ dòng thứ mấy.
 */
export async function groupRecords(
  tx: Tx,
  principal: Principal,
  { groups, measures = [], ...input }: RecordGroupsQuery,
): Promise<RecordGroups> {
  const sorts = groups.map((sort) => ({ desc: false, ...sort }))
  const scope = await resolveScope(tx, principal, { ...input, sorts })
  const { table, context } = scope
  const heavy = liftOf(scope)
  const fields = sorts.map(({ field: ref }) => {
    if (isFileType(findField(table.fields, ref).type)) {
      throw new AppError('bad_request', 'Không gom được theo cột file')
    }
    return sortField(context, ref)
  })
  const keys = heavy.within(() => fields.map((field) => sortKey(field, 't.')))
  const sums = heavy.within(() =>
    measures.map((ref) => {
      const field = findField(table.fields, ref)
      if (!['number', 'money'].includes(kindOf(field))) {
        throw new AppError('bad_request', `Cột ${field.name} không phải số nên không cộng được`)
      }
      return columnOf(field, 't.')
    }),
  )
  const list = (parts: SQL[]) => sql.join(parts, sql`, `)
  const viewer = table.partial ? principal.userId : null

  /** Quá nhiều nhóm thì bỏ dần tầng trong cùng. */
  for (let levels = fields.length; levels > 0; levels -= 1) {
    const shown = fields.slice(0, levels)
    const inner = list([
      ...keys.slice(0, levels).map((key, index) => sql`${key} as ${at('k', index)}`),
      ...sums.map((sum, index) => sql`${sum} as ${at('v', index)}`),
      ...(sums.length === 0 ? [sql`1 as one`] : []),
    ])
    const texts = shown.map((field, index) => {
      const key = at('k', index)
      const isNumber = !field.auto && ['number', 'money'].includes(kindOf(field))
      return sql`${isNumber ? sql`trim_scale(${key})` : key}::text as ${at('g', index)}`
    })
    const order = shown.map((field, index) => {
      const way = sql.raw(sorts[index]?.desc ? 'desc' : 'asc')
      return sql`${rankOf(context, field, at('k', index))} ${way} nulls last`
    })
    const rows = await cached(
      tx,
      sql`select ${list([
        ...texts,
        sql`count(*) as count`,
        ...sums.map((_, index) => sql`sum(${at('v', index)}) as ${at('m', index)}`),
      ])}
        from (select ${inner} from ${heavy.from()} where ${heavy.where}) s
        group by ${list(shown.map((_, index) => at('k', index)))}
        order by ${list(order)} limit ${MAX_GROUPS_SHOWN + 1}`,
      viewer,
    )
    if (rows.length > MAX_GROUPS_SHOWN) continue
    return {
      levels,
      exact: shown.every(({ type }) => isStored(type)),
      groups: rows.map((row) => ({
        keys: shown.map((field, index) => {
          const key = row[`g${index}`] ?? null
          const linked = findField(table.fields, field.id).type === 'link'
          return key && linked ? displayValue(field, key, context.directory) : key
        }),
        count: Number(row.count),
        values: sums.map((_, index) => {
          const value = row[`m${index}`] ?? null
          return value === null ? null : Number(value)
        }),
      })),
    }
  }
  return { levels: 0, exact: false, groups: [] }
}
