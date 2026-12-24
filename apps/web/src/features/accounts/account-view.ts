import type { Account } from '@simple/contracts'
import { searchKey } from '@simple/i18n'

export const PAGE_SIZE = 25

export type Sort = 'name' | 'seen'
/** Ngoài các giá trị này còn nhận mã của một nhóm quyền. */
export type Filter = 'all' | 'active' | 'admin' | 'disabled' | 'never' | (string & {})

const matches = (account: Account, filter: Filter) => {
  switch (filter) {
    case 'all':
      return true
    case 'active':
      return !account.disabledAt
    case 'admin':
      return account.role !== 'member'
    case 'disabled':
      return account.disabledAt !== null
    case 'never':
      return !account.lastSeenAt
    default:
      return account.groupIds.includes(filter)
  }
}

/** Tên tiếng Việt xếp theo tên gọi, là chữ cuối cùng. */
const givenName = (name: string) => name.trim().split(/\s+/).at(-1) ?? ''

const byName = (a: Account, b: Account) =>
  givenName(a.name).localeCompare(givenName(b.name), 'vi') || a.name.localeCompare(b.name, 'vi')

export function viewAccounts(
  accounts: Account[],
  { find, filter, sort, page }: { find: string; filter: Filter; sort: Sort; page: number },
) {
  const key = searchKey(find.trim())
  const found = accounts
    .filter((account) => matches(account, filter))
    .filter(({ name, email, title }) => searchKey(`${name} ${email} ${title}`).includes(key))
    .toSorted((a, b) =>
      sort === 'seen'
        ? (b.lastSeenAt ?? '').localeCompare(a.lastSeenAt ?? '') || byName(a, b)
        : byName(a, b),
    )
  const last = Math.max(0, Math.ceil(found.length / PAGE_SIZE) - 1)
  const at = Math.min(page, last)
  const start = at * PAGE_SIZE
  return { count: found.length, page: at, last, start, rows: found.slice(start, start + PAGE_SIZE) }
}
