import { type Field, foldText, kindOf, NewWidget, type WidgetConfig } from '@simple/contracts'

export interface Source {
  id: string
  name: string
  fields: Field[]
}
type Locale = 'vi' | 'en'

const SALES = /don (ban|hang|si)|hop dong|doanh thu|doanh so|orders?\b|contract|sales|revenue/
const DEBT = /cong no|con no|phai thu|con phai|owed|receivable|balance/
const STOCK = /ton kho|ton cuoi|so ton|in stock|on hand|inventory/
const REORDER = /can nhap|can mua|to reorder/
const LOST = /huy|thua|cancel|lost|tra hang/
const MAX = { number: 4, time: 1, bar: 3, list: 2 }

const WORDS = {
  sales: ['Doanh số', 'Sales'],
  count: ['Số {x}', '{x}'],
  countBy: ['{t} theo {x}', '{t} by {x}'],
  countOver: ['{t} theo thời gian', '{t} over time'],
  debt: ['Còn phải thu', 'Receivables'],
  debtTop: ['Nợ nhiều nhất', 'Largest balances'],
  low: ['Tồn kho thấp nhất', 'Lowest stock'],
  reorder: ['Cần nhập thêm', 'To reorder'],
  late: ['{t} quá hạn', '{t} overdue'],
} as const

/**
 * Dựng sẵn trang tổng quan từ tên và loại các cột: bảng bán hàng thì có doanh số, bảng công nợ thì
 * có phần còn phải thu, có cột tồn kho thì có danh sách sắp hết.
 */
export function suggestWidgets(tables: readonly Source[], locale: Locale): WidgetConfig[] {
  const found: WidgetConfig[] = []
  const say = (key: keyof typeof WORDS, x = '', t = '') =>
    WORDS[key][locale === 'vi' ? 0 : 1].replace('{x}', x).replace('{t}', t).slice(0, 80)
  const add = (widget: NewWidget) => {
    if (found.filter(({ type }) => type === widget.type).length >= MAX[widget.type]) return
    found.push(NewWidget.parse(widget))
  }

  const counted = (name: string) => say('count', locale === 'vi' ? name.toLowerCase() : name)
  // Bảng bán hàng đứng trước, để các con số quan trọng nhất không bị hết chỗ.
  const bySales = tables.toSorted(
    (a, b) => Number(SALES.test(foldText(b.name))) - Number(SALES.test(foldText(a.name))),
  )
  for (const { id: tableId, name, fields } of bySales) {
    const title = foldText(name)
    const of = (kind: string) => fields.filter((field) => kindOf(field) === kind)
    const called = (words: RegExp) =>
      [...of('money'), ...of('number')].find((field) => words.test(foldText(field.name)))
    const selects = of('select')
    const dates = of('date')
    const [money] = of('money')
    const day = dates.find(({ due }) => !due) ?? dates[0]
    const sum = (field: Field) => ({ field: field.id, fn: 'sum' as const })
    const skip = (which: (choice: Field['choices'][number]) => boolean) => ({
      match: 'all' as const,
      conditions: selects.flatMap(({ id, choices }) => {
        const value = choices.filter(which).map((choice) => choice.id)
        return value.length > 0 ? [{ field: id, op: 'isNone' as const, value }] : []
      }),
    })

    const owed = called(DEBT) ?? (DEBT.test(title) ? money : undefined)
    if (owed) {
      const filter = DEBT.test(title) ? skip(({ done }) => done) : undefined
      add({ tableId, name: say('debt'), type: 'number', measure: sum(owed), filter })
      const some = { field: owed.id, op: 'gt' as const, value: 0 }
      const conditions = [...(filter?.conditions ?? []), some]
      const list = { tableId, type: 'list' as const, by: owed.id }
      add({ ...list, name: say('debtTop'), filter: { match: 'all', conditions } })
    } else if (SALES.test(title) && money && day) {
      const filter = skip((choice) => LOST.test(foldText(choice.name)))
      const base = { tableId, measure: sum(money), dateField: day.id, filter }
      // Hai bảng bán hàng là hai con số khác nhau, nên chỉ bảng đầu được gọi là doanh số.
      const sales = found.some((widget) => widget.name === say('sales')) ? name : say('sales')
      add({ ...base, name: sales, type: 'number' })
      if (sales !== name) add({ ...base, name: counted(name), type: 'number', measure: null })
      add({ ...base, name: say('countOver', '', sales), type: 'time' })
      const [link] = of('link')
      if (link) add({ ...base, name: say('countBy', link.name, sales), type: 'bar', by: link.id })
      const [status] = selects
      if (status) {
        const bar = { tableId, type: 'bar' as const, by: status.id, dateField: day.id }
        add({ ...bar, name: say('countBy', status.name, name) })
      }
    }
    const reorder = called(REORDER)
    const stock = called(STOCK)
    if (reorder) {
      const conditions = [{ field: reorder.id, op: 'gt' as const, value: 0 }]
      const filter = { match: 'all' as const, conditions }
      add({ tableId, name: say('reorder'), type: 'list', by: reorder.id, filter })
    } else if (stock) {
      add({ tableId, name: say('low'), type: 'list', by: stock.id, desc: false })
    }
    const due = dates.find((field) => field.due)
    if (due) {
      const conditions = [{ field: due.id, op: 'overdue' as const }]
      const filter = { match: 'all' as const, conditions }
      add({ tableId, name: say('late', '', name), type: 'number', filter })
    }
  }

  // Bộ dữ liệu không giống việc bán hàng thì vẫn có số dòng và cách chia theo trạng thái.
  for (const { id: tableId, name, fields } of tables) {
    if (found.length >= 4) break
    if (found.some((widget) => widget.tableId === tableId)) continue
    const status = fields.find(({ type }) => type === 'select')
    const day = fields.find(({ type }) => type === 'date')
    add({ tableId, name: counted(name), type: 'number' })
    if (status) {
      add({ tableId, name: say('countBy', status.name, name), type: 'bar', by: status.id })
    }
    if (day) add({ tableId, name: say('countOver', '', name), type: 'time', dateField: day.id })
  }
  const order = ['number', 'time', 'bar', 'list']
  return found.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type))
}
