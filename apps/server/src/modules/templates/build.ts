import { type CellInput, currencyFor, type RecordFields } from '@simple/contracts'
import type { OperationContext } from '../../kernel/operation'
import { buildDashboard } from '../dashboards'
import { contextFor, createRecords } from '../records'
import { insertBase, insertField, insertTable, insertView, loadTable, viewConfig } from '../tables'
import { ME, type Sample, type Template, type TemplateTable, type Words } from './template'

const DAY = 86_400_000
const DONE = '✓'

type Say = (words: Words) => string

/** Lấy đúng thứ tiếng của một chữ viết dạng `Khách hàng|Customers`. */
export const inLocale =
  (locale: 'vi' | 'en'): Say =>
  (words) => {
    const [vi = '', en = vi] = words.split('|')
    return locale === 'en' ? en : vi
  }

const dayFromNow = (days: number) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(Date.now() + days * DAY)

/** Số tiền trong mẫu viết bằng đồng. Bản tiếng Anh dùng đô la nên phải đổi về cỡ hợp lý. */
const VND_PER_USD = 25_000

function rowsOf(
  { fields, rows }: TemplateTable,
  { say, locale, userId }: { say: Say; locale: 'vi' | 'en'; userId: string },
): RecordFields[] {
  const cell = (value: Sample, type: string | undefined): CellInput => {
    if (value === ME) return userId
    if (typeof value === 'number' && type === 'date') return dayFromNow(value)
    if (typeof value === 'number' && type === 'money' && locale === 'en') {
      return Math.round((value * 100) / VND_PER_USD) / 100
    }
    if (typeof value === 'string') return say(value)
    return Array.isArray(value) ? value.map(say) : (value as CellInput)
  }
  return rows.map((row) =>
    Object.fromEntries(
      row.map((value, index) => [say(fields[index]?.name ?? ''), cell(value, fields[index]?.type)]),
    ),
  )
}

/** Dựng cả bộ trong một giao dịch: hỏng một chỗ thì không để lại bộ dữ liệu dở dang. */
export async function build(
  ctx: OperationContext,
  template: Template,
  options: { name: string | undefined; locale: 'vi' | 'en'; samples: boolean },
) {
  const { tx, principal } = ctx
  const say = inLocale(options.locale)
  const baseId = await insertBase(ctx, {
    name: options.name ?? say(template.name),
    look: template.look,
  })
  const made = new Map<Words, string>()
  for (const item of template.tables) {
    const tableId = await insertTable(tx, principal, {
      baseId,
      name: say(item.name),
      viewName: say('Tất cả|All'),
      fields: item.fields.map(({ name, type, choices, to, due }) => ({
        name: say(name),
        type,
        ...(choices && {
          choices: choices.map((choice) => ({
            name: say(choice.replace(DONE, '')),
            done: choice.startsWith(DONE),
          })),
        }),
        ...(to && { linkTableId: made.get(to) }),
        ...(due && { due }),
        ...(type === 'money' && { currency: currencyFor(options.locale) }),
      })),
    })
    made.set(item.name, tableId)
    const table = await loadTable(tx, principal, tableId)
    for (const { name, type, by, filter, sorts } of item.views ?? []) {
      const config = {
        ...(by && { by: say(by) }),
        ...(filter && {
          filter: {
            match: 'all' as const,
            conditions: filter.map((condition) => ({ ...condition, field: say(condition.field) })),
          },
        }),
        ...(sorts && { sorts: sorts.map((sort) => ({ ...sort, field: say(sort.field) })) }),
      }
      await insertView(tx, {
        tableId,
        name: say(name),
        type,
        config: viewConfig(type, config, table.fields),
      })
    }
    if (options.samples) {
      const { directory } = await contextFor(tx, table)
      await createRecords(
        ctx,
        { table, directory, imported: true },
        rowsOf(item, { say, locale: options.locale, userId: ctx.userId }),
      )
    }
  }
  for (const { table, name, formula } of template.formulas ?? []) {
    await insertField(tx, principal, made.get(table) ?? '', {
      name: say(name),
      type: 'formula',
      formula: say(formula),
    })
  }
  await buildDashboard(ctx, baseId, options.locale)
  return baseId
}
