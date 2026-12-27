import {
  type CellInput,
  type Field,
  foldText,
  formatDate,
  formatLocation,
  formatMoney,
  formatNumber,
  kindOf,
  MAX_CELL_LENGTH,
  parseCheck,
  parseDate,
  parseLocation,
  parseNumber,
  readAuto,
} from '@simple/contracts'
import { agents, type Tx, users } from '@simple/db'
import { remembered } from '../../platform/structure'
import type { StoredField } from './columns'

/** Giá trị đã đọc xong, đúng dạng lưu trong cột thật. */
export type StoredValue = string | number | boolean | null

interface PersonEntry {
  id: string
  name: string
  email: string | null
}

/** Mọi người và mọi bot, để cột Người hiện được tên. */
export interface Directory {
  nameOf: (id: string) => string
  find: (text: string) => PersonEntry[]
  /** Mã theo thứ tự tên, dùng khi sắp xếp theo cột Người. */
  sorted: string[]
}

export const loadDirectory = (tx: Tx): Promise<Directory> =>
  remembered(tx, 'directory', () => readDirectory(tx))

async function readDirectory(tx: Tx): Promise<Directory> {
  const people: PersonEntry[] = [
    ...(await tx.select({ id: users.id, name: users.name, email: users.email }).from(users)),
    ...(await tx.select({ id: agents.id, name: agents.name }).from(agents)).map((agent) => ({
      ...agent,
      email: null,
    })),
  ]
  const byId = new Map(people.map((person) => [person.id, person]))
  return {
    nameOf: (id) => byId.get(id)?.name ?? '',
    find: (text) => {
      const wanted = foldText(text)
      const exact = byId.get(text)
      if (exact) return [exact]
      return people.filter(
        ({ name, email }) => foldText(name) === wanted || email?.toLowerCase() === wanted,
      )
    },
    sorted: people.sort((a, b) => a.name.localeCompare(b.name, 'vi')).map(({ id }) => id),
  }
}

export const choiceOf = (field: Pick<Field, 'choices'>, text: string) =>
  field.choices.find(({ id }) => id === text) ??
  field.choices.find(({ name }) => foldText(name) === foldText(text))

/** Giá trị đang lưu, viết ra như người đọc nhìn thấy. */
export function displayValue(
  field: Pick<Field, 'type' | 'choices' | 'formula' | 'currency'>,
  value: StoredValue | undefined,
  directory: Directory,
): string {
  if (value === null || value === undefined || value === '') return ''
  switch (kindOf(field)) {
    case 'money':
      return formatMoney(Number(value), field.currency)
    case 'number':
      return formatNumber(Number(value))
    case 'date':
      return formatDate(String(value))
    case 'check':
      return value === true ? '✓' : ''
    case 'select':
      return field.choices.find(({ id }) => id === value)?.name ?? ''
    case 'person':
      return directory.nameOf(String(value))
    default:
      return String(value)
  }
}

/** Đọc xong thì có `value`, không đọc được thì có `problem` nói rõ cần viết thế nào. */
export type Reading = { value: StoredValue } | { problem: string }

const quoted = (text: string) => `"${text.slice(0, 60)}"`

/** Hiểu cả mã lẫn cách viết thường ngày. Cột liên kết có cách đọc riêng, không đi qua đây. */
export function readValue(field: StoredField, input: CellInput, directory: Directory): Reading {
  if (Array.isArray(input)) return { problem: 'Cột này chỉ nhận một giá trị' }
  const type = kindOf(field)
  if (type === 'check') {
    return { value: typeof input === 'string' ? parseCheck(input) : Boolean(input) }
  }
  if (input === null || (typeof input === 'string' && !input.trim())) return { value: null }
  if (type === 'number' || type === 'money') {
    if (typeof input === 'number') return { value: input }
    const value = typeof input === 'string' ? parseNumber(input, type === 'money') : null
    if (value !== null && Math.abs(value) < 1e15) return { value }
    return {
      problem: `${quoted(String(input))} không phải là số. Ví dụ: 12.500.000 hoặc 12,5 triệu`,
    }
  }
  const text = String(input).trim()
  if (field.auto) {
    const seq = readAuto(field.auto, text)
    return seq === null ? { problem: `${quoted(text)} không phải số của cột này` } : { value: seq }
  }
  switch (type) {
    case 'date': {
      const value = parseDate(text)
      return value
        ? { value }
        : { problem: `${quoted(text)} không phải là ngày. Ví dụ: 31/12/2026` }
    }
    case 'location': {
      const value = parseLocation(text)
      return value
        ? { value: formatLocation(value) }
        : {
            problem: `${quoted(text)} không phải là vị trí. Ví dụ: 10.7769, 106.7009 hoặc link Google Maps đầy đủ`,
          }
    }
    case 'select': {
      const choice = choiceOf(field, text)
      if (choice) return { value: choice.id }
      const names = field.choices.map(({ name }) => name).join(', ')
      return { problem: `Không có lựa chọn ${quoted(text)}. Đang có: ${names || 'chưa có gì'}` }
    }
    case 'person': {
      const found = directory.find(text)
      if (found.length === 1 && found[0]) return { value: found[0].id }
      return {
        problem: found.length
          ? `Có ${found.length} người tên ${quoted(text)}, hãy dùng email hoặc mã`
          : `Không có người nào tên ${quoted(text)}`,
      }
    }
    default:
      return text.length > MAX_CELL_LENGTH
        ? { problem: `Mỗi ô chứa nhiều nhất ${MAX_CELL_LENGTH} ký tự` }
        : { value: text }
  }
}
