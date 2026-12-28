import type { Currency, FieldType, FormulaResult } from '@simple/contracts'
import { type SQL, sql } from 'drizzle-orm'
import { columnOf, isJoined, type StoredField, storeOf } from '../columns'
import { type Compiled, FormulaError, type Node, type Operator, type Path, walk } from './ast'
import { liftFor } from './lift'

type Kind = FormulaResult | 'blank'
interface Part {
  kind: Kind
  /** Đơn vị khi là tiền. Trống khi trộn nhiều đơn vị, vì không tự đổi tỉ giá được. */
  currency?: Currency | null | undefined
  /** `own` là tên tắt của dòng đang tính, `row` là của dòng đang được cộng. */
  sql: (own: string, row: string) => SQL
}

const isNumber = (kind: Kind) => kind === 'number' || kind === 'money' || kind === 'blank'
/** Tiền tính với số thường vẫn là đơn vị đó, hai đơn vị khác nhau thì không còn là đơn vị nào. */
const currencyOf = (parts: readonly (Part | undefined)[]): Currency | null => {
  const found = new Set(
    parts.flatMap((part) => (part?.kind === 'money' ? [part.currency ?? null] : [])),
  )
  const [only = null] = found
  return found.size === 1 ? only : null
}
const WORDS: Record<Kind, string> = {
  number: 'số',
  money: 'tiền',
  text: 'chữ',
  date: 'ngày',
  check: 'đúng hoặc sai',
  blank: 'ô trống',
}
/** Ngày hôm nay của người dùng ở Việt Nam, không theo giờ của máy chủ. */
const TODAY = sql`(now() at time zone 'Asia/Ho_Chi_Minh')::date`
const zero = (value: SQL) => sql`coalesce(${value}, 0)`
/** Cộng quá nhiều ngày thì PostgreSQL báo lỗi và cả bảng không mở được. */
const days = (value: SQL) => sql`least(greatest(round(${zero(value)}), -300000), 300000)::int`
const text = (value: SQL, kind: Kind) =>
  kind === 'date'
    ? sql`coalesce(to_char(${value}, 'DD/MM/YYYY'), '')`
    : kind === 'check'
      ? sql`case when ${value} then '✓' else '' end`
      : isNumber(kind)
        ? sql`coalesce(trim_scale(${value})::text, '')`
        : sql`coalesce(${value}, '')`

/** Mỗi lớp là một vòng đi qua bảng khác cho từng dòng, quá ba lớp thì bảng mở rất chậm. */
const MAX_LEVELS = 3
const MAX_SIZE = 400

const KINDS: Partial<Record<FieldType, Kind>> = {
  text: 'text',
  phone: 'text',
  select: 'text',
  location: 'text',
  auto: 'text',
  number: 'number',
  money: 'money',
  date: 'date',
  check: 'check',
}

/** Kiểm tra kiểu rồi dịch sang SQL. Cột không còn hoặc đổi sang kiểu khác thì báo lỗi rõ ràng. */
export function compile(root: Node, fieldOf: (id: string) => StoredField | undefined): Compiled {
  const tables = new Set<string>()
  let level = 0
  let depth = 0
  let size = 0
  const grow = (levels: number, nodes: number) => {
    depth = Math.max(depth, level + levels)
    size += nodes
    if (depth > MAX_LEVELS || size > MAX_SIZE) {
      throw new FormulaError('Công thức đi qua quá nhiều bảng hoặc quá dài, hãy tách nhỏ ra')
    }
  }
  const need = (id: string) => {
    const field = fieldOf(id)
    if (!field) throw new FormulaError('Công thức dùng một cột đã bị xóa')
    return field
  }

  const column = (id: string, at: (own: string, row: string) => string): Part => {
    const field = need(id)
    if (field.type === 'formula') {
      const { compiled } = field
      if (!compiled) throw new FormulaError(`Cột ${field.name} đang có công thức lỗi`)
      for (const table of compiled.tables) tables.add(table)
      grow(compiled.depth, compiled.size)
      return {
        kind: compiled.result,
        currency: field.currency ?? compiled.currency,
        sql: (own, row) => compiled.sql(at(own, row)),
      }
    }
    const kind = KINDS[field.type]
    if (!kind || isJoined(field.type)) {
      throw new FormulaError(`Cột ${field.name} chưa dùng được trong công thức`)
    }
    if (field.type !== 'select') {
      return { kind, currency: field.currency, sql: (own, row) => columnOf(field, at(own, row)) }
    }
    // Cột chọn một lưu bằng mã, công thức cần chữ.
    const cases = field.choices.map(
      ({ id: choice, name }) => sql`when ${choice}::uuid then ${name}::text`,
    )
    if (cases.length === 0) return { kind, sql: () => sql`null::text` }
    return {
      kind,
      sql: (own, row) => sql`case ${columnOf(field, at(own, row))} ${sql.join(cases, sql` `)} end`,
    }
  }

  /**
   * Câu con đọc các dòng được nối. Tên tắt tăng dần theo độ sâu nên các bảng lồng nhau không lẫn.
   * `alone` là phần bên trong không nhắc tới dòng đang tính, nên gom trước cho mọi dòng được.
   */
  const joined = (
    path: Path,
    build: (own: string, row: string) => SQL,
    { first = false, alone = true }: { first?: boolean; alone?: boolean } = {},
  ) => {
    const link = need(path.link)
    const target = path.dir === 'out' ? (link.linkTableId ?? '') : link.tableId
    tables.add(target)
    const [here, there] = path.dir === 'out' ? ['from_id', 'to_id'] : ['to_id', 'from_id']
    const source = (depth: number) => {
      const [l, r] = [`l${depth}`, `r${depth}`]
      return sql`from data_links ${sql.raw(l)} join ${storeOf(target)} ${sql.raw(r)}
          on ${sql.raw(`${r}.id = ${l}.${there}`)} and ${sql.raw(r)}.deleted_at is null
        where ${sql.raw(l)}.field_id = ${path.link}`
    }
    const part = {}
    const gathered = (only?: SQL) => {
      const key = sql.raw(`l1.${here}`)
      const pick = first ? sql`distinct on (${key})` : sql``
      const tail = first ? sql`order by ${key}, l1.position` : sql`group by ${key}`
      return sql`select ${pick} ${key} as id, ${build('', 'r1.')} as v ${source(1)}
        ${only ? sql`and ${key} in (${only})` : sql``} ${tail}`
    }
    return (own: string): SQL => {
      const lift = alone ? liftFor(own) : undefined
      if (lift) return sql.raw(`${lift.add(part, gathered)}.v`)
      const depth = Number(/^r(\d+)\.$/.exec(own)?.[1] ?? 0) + 1
      const tail = first ? sql`order by ${sql.raw(`l${depth}`)}.position limit 1` : sql``
      return sql`(select ${build(own, `r${depth}.`)} ${source(depth)}
        and ${sql.raw(`l${depth}.${here} = ${own}id`)} ${tail})`
    }
  }

  /** Dựng phần nằm trong câu con, để đếm số lớp. */
  const inner = <T>(make: () => T): T => {
    level += 1
    const made = make()
    level -= 1
    return made
  }

  const build = (node: Node): Part => {
    grow(0, 1)
    switch (node.k) {
      case 'num':
        return { kind: 'number', sql: () => sql`${node.v}::numeric` }
      case 'text':
        return node.v
          ? { kind: 'text', sql: () => sql`${node.v}::text` }
          : { kind: 'blank', sql: () => sql`null` }
      case 'choice': {
        const name = need(node.field).choices.find(({ id }) => id === node.id)?.name
        if (name === undefined) throw new FormulaError('Công thức dùng một lựa chọn đã bị xóa')
        return { kind: 'text', sql: () => sql`${name}::text` }
      }
      case 'own':
        return column(node.field, (own) => own)
      case 'row':
        return column(node.field, (_, row) => row)
      case 'look': {
        const part = inner(() => {
          grow(0, 0)
          return column(node.field, (_, row) => row)
        })
        return { ...part, sql: joined(node.path, part.sql, { first: true }) }
      }
      case 'agg':
        return aggregate(node)
      case 'neg': {
        const part = number(build(node.a), 'dấu trừ')
        return { ...part, sql: (own, row) => sql`(- ${part.sql(own, row)})` }
      }
      case 'fn':
        return call(node)
      case 'op':
        return operate(node.op, node.a, node.b)
    }
  }

  const number = (part: Part, where: string) => {
    if (isNumber(part.kind)) return part
    throw new FormulaError(`${where} cần số, đang gặp ${WORDS[part.kind]}`)
  }
  const check = (part: Part, where: string) => {
    if (part.kind === 'check') return part
    throw new FormulaError(`${where} cần một phép so sánh, đang gặp ${WORDS[part.kind]}`)
  }

  const aggregate = (node: Extract<Node, { k: 'agg' }>): Part => {
    const { fn, path } = node
    const name = fn.toUpperCase()
    const [of, where] = inner(() => {
      grow(0, 0)
      return [
        node.of && build(node.of),
        node.where && check(build(node.where), `Điều kiện của ${name}`),
      ]
    })
    const ordered = of && (fn === 'min' || fn === 'max') && of.kind === 'date'
    if (of && fn !== 'count' && !ordered) number(of, name)
    const value = (own: string, row: string) => {
      const inner = of ? of.sql(own, row) : sql`*`
      const filter = where ? sql` filter (where ${where.sql(own, row)})` : sql``
      return sql`${sql.raw(fn)}(${inner})${filter}`
    }
    const inside = [node.of, node.where].flatMap((part) => (part ? [...walk(part)] : []))
    const alone = inside.every(({ k }) => k !== 'own' && k !== 'look' && k !== 'agg')
    const read = joined(path, value, { alone })
    return {
      kind: fn === 'count' ? 'number' : (of?.kind ?? 'number'),
      currency: of?.currency,
      // Không có dòng nào được nối thì tổng và số đếm là 0.
      sql: (own) =>
        fn === 'sum'
          ? zero(read(own))
          : fn === 'count'
            ? sql`${zero(read(own))}::numeric`
            : read(own),
    }
  }

  const operate = (op: Operator, left: Node, right: Node): Part => {
    const a = build(left)
    const b = build(right)
    const make = (kind: Kind, join: (x: SQL, y: SQL) => SQL): Part => ({
      kind,
      currency: currencyOf([a, b]),
      sql: (own, row) => sql`(${join(a.sql(own, row), b.sql(own, row))})`,
    })
    if (op === '&') return make('text', (x, y) => sql`${text(x, a.kind)} || ${text(y, b.kind)}`)
    if (op === '+' || op === '-') {
      if (a.kind === 'date' && b.kind === 'date' && op === '-') {
        return make('number', (x, y) => sql`(${x} - ${y})::numeric`)
      }
      if (a.kind === 'date' && isNumber(b.kind)) {
        return make('date', (x, y) => sql`${x} ${sql.raw(op)} ${days(y)}`)
      }
      number(a, `Phép ${op}`)
      number(b, `Phép ${op}`)
      const kind = a.kind === 'money' || b.kind === 'money' ? 'money' : 'number'
      // Ô chưa nhập được tính là 0, như Excel.
      return make(kind, (x, y) => sql`${zero(x)} ${sql.raw(op)} ${zero(y)}`)
    }
    if (op === '*' || op === '/') {
      number(a, `Phép ${op}`)
      number(b, `Phép ${op}`)
      if (op === '*') {
        const kind = a.kind === 'money' || b.kind === 'money' ? 'money' : 'number'
        return make(kind, (x, y) => sql`${x} * ${y}`)
      }
      const kind = a.kind === 'money' && b.kind !== 'money' ? 'money' : 'number'
      return make(kind, (x, y) => sql`round(${x} / nullif(${y}, 0), 6)`)
    }
    const alike =
      a.kind === b.kind ||
      (isNumber(a.kind) && isNumber(b.kind)) ||
      a.kind === 'blank' ||
      b.kind === 'blank'
    if (!alike) {
      throw new FormulaError(`Không so sánh được ${WORDS[a.kind]} với ${WORDS[b.kind]}`)
    }
    // Ô trống so với chữ là khác nhau, không phải là "không biết".
    if (op === '=') return make('check', (x, y) => sql`${x} is not distinct from ${y}`)
    if (op === '<>') return make('check', (x, y) => sql`${x} is distinct from ${y}`)
    return make('check', (x, y) => sql`coalesce(${x} ${sql.raw(op)} ${y}, false)`)
  }

  const call = ({ fn, args }: Extract<Node, { k: 'fn' }>): Part => {
    const name = fn.toUpperCase()
    const parts = args.map(build)
    const each = (own: string, row: string) => parts.map((part) => part.sql(own, row))
    const list = (own: string, row: string) => sql.join(each(own, row), sql`, `)
    if (fn === 'today') return { kind: 'date', sql: () => TODAY }
    if (fn === 'and' || fn === 'or') {
      for (const part of parts) check(part, name)
      const word = sql.raw(` ${fn} `)
      return { kind: 'check', sql: (own, row) => sql`(${sql.join(each(own, row), word)})` }
    }
    const [first, second, third] = parts as [Part, Part | undefined, Part | undefined]
    if (fn === 'not') {
      check(first, name)
      return { kind: 'check', sql: (own, row) => sql`(not ${first.sql(own, row)})` }
    }
    if (fn === 'isblank') {
      return { kind: 'check', sql: (own, row) => sql`(${first.sql(own, row)} is null)` }
    }
    if (fn === 'if') {
      check(first, 'Phần đầu của IF')
      const kind = unify([second, third], name)
      return {
        kind,
        currency: currencyOf([second, third]),
        sql: (own, row) =>
          sql`(case when ${first.sql(own, row)} then ${second?.sql(own, row)} else ${third?.sql(own, row) ?? sql`null`} end)`,
      }
    }
    if (fn === 'min' || fn === 'max') {
      const kind = unify(parts, name)
      const pick = sql.raw(fn === 'min' ? 'least' : 'greatest')
      return {
        kind,
        currency: currencyOf(parts),
        sql: (own, row) => sql`${pick}(${list(own, row)})`,
      }
    }
    number(first, name)
    if (fn === 'abs') return { ...first, sql: (own, row) => sql`abs(${first.sql(own, row)})` }
    const digits = args[1] ? wholeOf(args[1]) : 0
    return {
      ...first,
      sql: (own, row) => sql`round(${first.sql(own, row)}, ${sql.raw(String(digits))})`,
    }
  }

  const root_ = build(root)
  const result: FormulaResult = root_.kind === 'blank' ? 'text' : root_.kind
  const cast = sql.raw(
    { number: 'numeric', money: 'numeric', text: 'text', date: 'date', check: 'boolean' }[result],
  )
  return {
    result,
    currency: result === 'money' ? (root_.currency ?? null) : null,
    sql: (prefix) => sql`(${root_.sql(prefix, prefix)})::${cast}`,
    depth,
    size,
    tables: [...tables],
  }
}

/** Số chữ số sau dấu phẩy phải viết thẳng ra, âm là làm tròn tới hàng chục, trăm, nghìn. */
function wholeOf(node: Node): number {
  const value =
    node.k === 'num' ? node.v : node.k === 'neg' && node.a.k === 'num' ? -node.a.v : Number.NaN
  if (Number.isInteger(value) && Math.abs(value) <= 9) return value
  throw new FormulaError('Phần thứ hai của ROUND là một số nguyên, ví dụ ROUND({Giá trị}, -3)')
}

function unify(parts: readonly (Part | undefined)[], name: string): Kind {
  const kinds = parts.flatMap((part) => (part && part.kind !== 'blank' ? part.kind : []))
  const [first = 'blank'] = kinds
  if (kinds.every((kind) => kind === first)) return first
  if (kinds.every(isNumber)) return 'money'
  throw new FormulaError(
    `Các kết quả của ${name} phải cùng loại, đang có ${[...new Set(kinds)].map((kind) => WORDS[kind]).join(' và ')}`,
  )
}
