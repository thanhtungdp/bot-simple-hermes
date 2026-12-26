import type { StoredField } from '../columns'
import type { Node, Operator } from './ast'
import type { Route, Scope } from './names'
import { looksGrouped } from './tokens'

const LEVEL: Record<Operator, number> = {
  '=': 1,
  '<>': 1,
  '<': 1,
  '<=': 1,
  '>': 1,
  '>=': 1,
  '&': 2,
  '+': 3,
  '-': 3,
  '*': 4,
  '/': 4,
}
const GONE = '{?}'

/** Viết lại công thức bằng tên cột hiện giờ. */
export function printFormula(root: Node, { fields, routes }: Scope): string {
  const own = (id: string) => {
    const field = fields.find((item) => item.id === id)
    return field ? `{${field.name}}` : GONE
  }
  const routeOf = ({ link, dir }: Route['path']) =>
    routes.find(({ path }) => path.link === link && path.dir === dir)
  const inRoute = (route: Route | undefined, id: string) => {
    const field = route?.fields.find((item) => item.id === id)
    return route && field ? `{${route.name}.${field.name}}` : GONE
  }
  const all: StoredField[] = [fields, ...routes.map((route) => route.fields)].flat()

  const print = (node: Node, outer: number, route?: Route): string => {
    switch (node.k) {
      case 'num':
        return looksGrouped(String(node.v)) ? `${node.v}0` : String(node.v)
      case 'text':
        return `"${node.v}"`
      case 'choice': {
        const field = all.find(({ id }) => id === node.field)
        return `"${field?.choices.find(({ id }) => id === node.id)?.name ?? '?'}"`
      }
      case 'own':
        return own(node.field)
      case 'row':
        return inRoute(route, node.field)
      case 'look':
        return inRoute(routeOf(node.path), node.field)
      case 'neg':
        return `-${print(node.a, 5, route)}`
      case 'fn':
        return `${node.fn.toUpperCase()}(${node.args.map((arg) => print(arg, 0, route)).join(', ')})`
      case 'agg': {
        const to = routeOf(node.path)
        const whole = to ? `{${to.name}}` : GONE
        const parts = [node.of ? print(node.of, 0, to) : whole]
        if (node.where) parts.push(print(node.where, 0, to))
        return `${node.fn.toUpperCase()}(${parts.join(', ')})`
      }
      case 'op': {
        const level = LEVEL[node.op]
        // Vế phải cùng bậc phải giữ ngoặc: a - (b - c).
        const text = `${print(node.a, level, route)} ${node.op} ${print(node.b, level + 1, route)}`
        return level < outer ? `(${text})` : text
      }
    }
  }
  return print(root, 0)
}
