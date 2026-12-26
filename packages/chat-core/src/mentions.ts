import type { Conversation, Mentionable, Person } from '@simple/contracts'
import { searchKey } from '@simple/i18n'

/** Từ dấu @ gần nhất tới con trỏ. Tên có dấu cách nên không dừng ở dấu cách. */
const TYPING = /(?:^|[^\p{L}\p{N}_])@([^@\n]{0,40})$/u

/** Người hoặc bot gọi tên được, kèm chữ đã bỏ dấu để tìm nhanh khi nhóm đông. */
export interface Callable {
  target: Mentionable
  key: string
}

/** Mọi người và bot trong nhóm, trừ mình. Tính một lần cho mỗi nhóm, không tính lại theo từng phím. */
export function callablesOf(
  { kind, agents }: Pick<Conversation, 'kind' | 'agents'>,
  members: readonly Person[],
  meId: string,
): Callable[] {
  if (kind !== 'channel') return []
  const named = (kind: Mentionable['kind'], list: readonly Person[]) =>
    list.map(({ id, name }): Callable => ({ target: { kind, id, name }, key: searchKey(name) }))
  return [
    ...named('agent', agents),
    ...named(
      'user',
      members.filter(({ id }) => id !== meId),
    ),
  ]
}

/** Phần chữ đang gõ sau dấu @, hoặc `undefined` khi con trỏ không ở sau dấu @ nào. */
export const typedName = (text: string, caret: number) => TYPING.exec(text.slice(0, caret))?.[1]

/** Tên có từ bắt đầu bằng chữ đang gõ thì đứng trước. */
export function findCallables(callables: readonly Callable[], typed: string): Mentionable[] {
  const key = searchKey(typed)
  if (!key) return callables.map(({ target }) => target)
  const first: Mentionable[] = []
  const rest: Mentionable[] = []
  for (const { target, key: name } of callables) {
    if (name.startsWith(key) || name.includes(` ${key}`)) first.push(target)
    else if (name.includes(key)) rest.push(target)
  }
  return [...first, ...rest]
}

/** Chữ mới sau khi chọn một tên, và chỗ đặt con trỏ. */
export function putName(text: string, caret: number, typed: string, name: string) {
  const before = `${text.slice(0, caret - typed.length - 1)}@${name} `
  return { text: before + text.slice(caret).trimStart(), caret: before.length }
}
