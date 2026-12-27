import type { Currency, FormulaResult } from '@simple/contracts'
import type { SQL } from 'drizzle-orm'

export const AGGREGATES = ['sum', 'count', 'avg', 'min', 'max'] as const
export type Aggregate = (typeof AGGREGATES)[number]
export const FUNCTIONS = [
  'if',
  'and',
  'or',
  'not',
  'round',
  'abs',
  'min',
  'max',
  'today',
  'isblank',
] as const
export type FunctionName = (typeof FUNCTIONS)[number]
export type Operator = '+' | '-' | '*' | '/' | '&' | '=' | '<>' | '<' | '<=' | '>' | '>='

/** Đi từ dòng này tới các dòng được nối: `out` theo cột liên kết của bảng này, `in` là chiều ngược lại. */
export interface Path {
  link: string
  dir: 'out' | 'in'
}

/** Công thức được lưu dạng cây, trỏ tới cột bằng mã nên đổi tên cột hay lựa chọn không làm hỏng. */
export type Node =
  | { k: 'num'; v: number }
  | { k: 'text'; v: string }
  /** Một lựa chọn của cột chọn một, chỉ đứng trong phép so sánh. */
  | { k: 'choice'; field: string; id: string }
  /** Cột của chính dòng này. */
  | { k: 'own'; field: string }
  /** Cột của dòng đang được cộng, chỉ có bên trong SUM, COUNT… */
  | { k: 'row'; field: string }
  /** Cột của dòng đầu tiên được nối. */
  | { k: 'look'; path: Path; field: string }
  | { k: 'agg'; fn: Aggregate; path: Path; of: Node | null; where: Node | null }
  | { k: 'op'; op: Operator; a: Node; b: Node }
  | { k: 'neg'; a: Node }
  | { k: 'fn'; fn: FunctionName; args: Node[] }

/** Công thức đã kiểm tra xong, viết ra SQL được cho bất kỳ cách đặt tên bảng nào. */
export interface Compiled {
  result: FormulaResult
  currency: Currency | null
  sql: (prefix: string) => SQL
  /** Số lớp câu con lồng nhau và tổng số phép tính, để chặn công thức quá nặng. */
  depth: number
  size: number
  /** Các bảng khác mà kết quả phụ thuộc vào. */
  tables: string[]
}

/** Lỗi do người viết công thức, câu báo hiện thẳng cho họ. */
export class FormulaError extends Error {}

export function* walk(node: Node): Generator<Node> {
  yield node
  if (node.k === 'op') {
    yield* walk(node.a)
    yield* walk(node.b)
  } else if (node.k === 'neg') yield* walk(node.a)
  else if (node.k === 'fn') for (const arg of node.args) yield* walk(arg)
  else if (node.k === 'agg') {
    if (node.of) yield* walk(node.of)
    if (node.where) yield* walk(node.where)
  }
}

/** Mọi cột mà công thức nhắc tới, kể cả cột liên kết. */
export function fieldsIn(node: Node): string[] {
  const ids = new Set<string>()
  for (const part of walk(node)) {
    if ('field' in part) ids.add(part.field)
    if ('path' in part) ids.add(part.path.link)
  }
  return [...ids]
}
