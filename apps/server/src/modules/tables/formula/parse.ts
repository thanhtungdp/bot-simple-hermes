import { foldText } from '@simple/contracts'
import type { StoredField } from '../columns'
import {
  AGGREGATES,
  type Aggregate,
  FormulaError,
  FUNCTIONS,
  type FunctionName,
  type Node,
  type Operator,
} from './ast'
import { lookUp, type Route, type Scope } from './names'
import { type Token, tokenize } from './tokens'

const ALIASES: Record<string, string> = { average: 'avg', sumif: 'sum', countif: 'count' }
const LEVELS: readonly (readonly Operator[])[] = [
  ['=', '<>', '<', '<=', '>', '>='],
  ['&'],
  ['+', '-'],
  ['*', '/'],
]
const ARITY: Partial<Record<FunctionName, [number, number]>> = {
  if: [2, 3],
  not: [1, 1],
  round: [1, 2],
  abs: [1, 1],
  today: [0, 0],
  isblank: [1, 1],
}
const MAX_DEPTH = 40
export const FORMULA_HELP =
  'SUM, COUNT, AVG, MIN, MAX, IF, AND, OR, NOT, ROUND, ABS, TODAY, ISBLANK'

const isAggregate = (name: string): name is Aggregate =>
  (AGGREGATES as readonly string[]).includes(name)
const isFunction = (name: string): name is FunctionName =>
  (FUNCTIONS as readonly string[]).includes(name)

class Parser {
  private at = 0
  private depth = 0
  /** Bảng đang được cộng, biết được khi gặp cột đầu tiên của bảng đó. */
  private inside: { route: Route | null } | null = null

  constructor(
    private readonly tokens: readonly Token[],
    private readonly scope: Scope,
  ) {}

  parse(): Node {
    if (this.tokens.length === 0) throw new FormulaError('Công thức đang trống')
    const node = this.binary(0)
    const extra = this.tokens[this.at]
    if (extra) throw new FormulaError(`Thừa "${extra.v}" ở cuối, có thể thiếu một phép tính`)
    return node
  }

  private sign(...signs: string[]): string | undefined {
    const token = this.tokens[this.at]
    if (token?.t !== 'sign' || !signs.includes(token.v)) return undefined
    this.at += 1
    return token.v
  }

  private need(sign: string) {
    if (!this.sign(sign)) throw new FormulaError(`Thiếu dấu ${sign}`)
  }

  private binary(level: number): Node {
    const signs = LEVELS[level]
    if (!signs) return this.unary()
    let left = this.binary(level + 1)
    for (let op = this.sign(...signs); op; op = this.sign(...signs)) {
      const right = this.binary(level + 1)
      const isMatch = op === '=' || op === '<>'
      left = {
        k: 'op',
        op: op as Operator,
        a: isMatch ? this.choice(left, right) : left,
        b: isMatch ? this.choice(right, left) : right,
      }
    }
    return left
  }

  /** Chữ được so với cột chọn một thì phải là một lựa chọn đang có. */
  private choice(node: Node, other: Node): Node {
    if (node.k !== 'text' || !node.v || !('field' in other) || other.k === 'choice') return node
    const field = this.fieldOf(other.field)
    if (field?.type !== 'select') return node
    const choice = field.choices.find(({ name }) => foldText(name) === foldText(node.v))
    if (choice) return { k: 'choice', field: field.id, id: choice.id }
    const names = field.choices.map(({ name }) => name).join(', ')
    throw new FormulaError(`Cột ${field.name} không có lựa chọn "${node.v}". Đang có: ${names}`)
  }

  private fieldOf(id: string): StoredField | undefined {
    const { fields, routes } = this.scope
    return [fields, ...routes.map((route) => route.fields)].flat().find((field) => field.id === id)
  }

  private unary(): Node {
    this.depth += 1
    if (this.depth > MAX_DEPTH) throw new FormulaError('Công thức lồng nhau quá nhiều')
    const minus = this.sign('-', '+')
    const node = minus ? this.unary() : this.value()
    this.depth -= 1
    return minus === '-' ? { k: 'neg', a: node } : node
  }

  private value(): Node {
    if (this.sign('(')) {
      const node = this.binary(0)
      this.need(')')
      return node
    }
    const token = this.tokens[this.at]
    if (!token) throw new FormulaError('Công thức chưa viết xong')
    this.at += 1
    if (token.t === 'num') return { k: 'num', v: token.v }
    if (token.t === 'text') return { k: 'text', v: token.v }
    if (token.t === 'ref') return this.ref(token.v)
    if (token.t === 'name') return this.call(ALIASES[token.v] ?? token.v)
    throw new FormulaError(`Không mong đợi dấu ${token.v} ở đây`)
  }

  private ref(name: string): Node {
    const named = lookUp(this.scope, name)
    if ('own' in named) return { k: 'own', field: named.own.id }
    const { route, field } = named
    if (!this.inside) {
      if (field && route.path.dir === 'out') return { k: 'look', path: route.path, field: field.id }
      const example = `{${route.name}.${field?.name ?? route.fields[0]?.name ?? ''}}`
      throw new FormulaError(
        `Bảng ${route.name} có nhiều dòng, hãy viết SUM(${example}) hoặc COUNT({${route.name}})`,
      )
    }
    if (this.inside.route && this.inside.route !== route) {
      throw new FormulaError('Mỗi SUM hoặc COUNT chỉ đi qua một bảng, hãy tách thành hai phần')
    }
    this.inside.route = route
    // Chỉ có tên bảng, dùng trong COUNT.
    return field ? { k: 'row', field: field.id } : { k: 'row', field: '' }
  }

  private args(): Node[] {
    this.need('(')
    const args: Node[] = []
    if (this.sign(')')) return args
    do args.push(this.binary(0))
    while (this.sign(','))
    this.need(')')
    return args
  }

  private call(name: string): Node {
    if (isAggregate(name) && !this.inside) {
      const state: { route: Route | null } = { route: null }
      this.inside = state
      const args = this.args()
      this.inside = null
      if (state.route) return this.aggregate(name, state.route, args)
      if (!isFunction(name)) {
        throw new FormulaError(
          `${name.toUpperCase()} cần cột của bảng khác, ví dụ ${name.toUpperCase()}({Đơn hàng.Giá trị}). Trong cùng một dòng thì dùng dấu +`,
        )
      }
      return this.scalar(name, args)
    }
    if (!isFunction(name)) {
      throw new FormulaError(`Không có hàm ${name.toUpperCase()}. Dùng được: ${FORMULA_HELP}`)
    }
    return this.scalar(name, this.args())
  }

  private aggregate(fn: Aggregate, { path, name }: Route, args: Node[]): Node {
    const [first, where = null, ...more] = args
    if (more.length > 0) throw new FormulaError(`${fn.toUpperCase()} nhận một cột và một điều kiện`)
    const bare = (node: Node | null | undefined) => node?.k === 'row' && node.field === ''
    const of = bare(first) ? null : (first ?? null)
    if (bare(where)) throw new FormulaError('Điều kiện cần một phép so sánh')
    if (!of && fn !== 'count') {
      throw new FormulaError(`${fn.toUpperCase()} cần một cột, ví dụ {${name}.Giá trị}`)
    }
    // Đếm theo điều kiện viết gọn: COUNT({Đơn hàng.Trạng thái} = "Mới").
    if (fn === 'count' && of?.k === 'op' && !where)
      return { k: 'agg', fn, path, of: null, where: of }
    return { k: 'agg', fn, path, of, where }
  }

  private scalar(fn: FunctionName, args: Node[]): Node {
    const [least, most] = ARITY[fn] ?? [1, 20]
    if (args.length < least || args.length > most) {
      throw new FormulaError(
        `${fn.toUpperCase()} cần ${least === most ? least : `${least} tới ${most}`} phần, đang có ${args.length}`,
      )
    }
    return { k: 'fn', fn, args }
  }
}

export function parseFormula(text: string, scope: Scope): Node {
  const node = new Parser(tokenize(text), scope).parse()
  if (JSON.stringify(node).includes('"field":""')) {
    throw new FormulaError('Tên bảng đứng một mình chỉ dùng được trong COUNT')
  }
  return node
}
