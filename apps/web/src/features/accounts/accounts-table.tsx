import type { Account, PermissionGroup } from '@simple/contracts'
import { clockTime, type Locale, momentLabel, type Translate } from '@simple/i18n'
import { cx, Icon, IconButton, Select } from '@simple/ui-web'
import { type ReactNode, useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { PersonFace } from '../people/person-face'
import { type Filter, PAGE_SIZE, type Sort, viewAccounts } from './account-view'
import { countBots, reachOf } from './reach'

const JUST_NOW_MS = 6 * 60_000
/** Đủ rộng mới hiện các cột phụ. Hẹp thì gộp vào dưới tên. */
const WIDE_CELL = 'px-3 py-2.5 align-middle max-[899px]:hidden'

function seenLabel(t: Translate, locale: Locale, at: string | null) {
  if (!at) return t('accounts.seenNever')
  const date = new Date(at)
  if (Date.now() - date.getTime() < JUST_NOW_MS) return t('accounts.seenNow')
  const today = date.toDateString() === new Date().toDateString()
  return today ? clockTime(at, locale) : momentLabel(at, locale)
}

function SortHeader({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx('flex min-h-9 items-center gap-1 font-semibold', active && 'text-accent')}
    >
      {children}
      <span className={active ? undefined : 'opacity-35'}>
        <Icon name="chevronDown" size={16} />
      </span>
    </button>
  )
}

/** Bảng tài khoản cho công ty vài trăm người: tìm, lọc, sắp xếp và chia trang ngay trên máy. */
export function AccountsTable({
  accounts,
  groups,
  onOpen,
}: {
  accounts: Account[]
  groups: PermissionGroup[]
  onOpen: (id: string) => void
}) {
  const { t, locale } = useLocale()
  const me = useMe()
  const agents = useChat((state) => state.agents)
  const [find, setFind] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('name')
  const [page, setPage] = useState(0)
  const view = viewAccounts(accounts, { find, filter, sort, page })
  const first =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value)
      setPage(0)
    }
  const sortBy = first(setSort)

  const rightsOf = ({ role, groupIds, disabledAt }: Account) => {
    if (disabledAt) return t('people.disabled')
    const names = groups.filter(({ id }) => groupIds.includes(id)).map(({ name }) => name)
    return role === 'member' && names.length > 0 ? names.join(', ') : t(`role.${role}`)
  }
  const botsOf = (account: Account) => {
    const count = account.disabledAt ? 0 : countBots(reachOf(account, groups, agents))
    return count ? t('accounts.botCount', { count }) : t('accounts.noBots')
  }
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label className="flex h-10 min-w-52 flex-1 items-center gap-2 rounded-full border-[1.5px] border-field-line bg-field px-3.5 text-muted focus-within:border-accent">
          <Icon name="search" size={18} />
          <input
            type="search"
            value={find}
            onChange={(event) => first(setFind)(event.target.value)}
            aria-label={t('accounts.find')}
            placeholder={t('accounts.find')}
            className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none"
          />
        </label>
        <Select<Filter>
          compact
          label={t('accounts.filter')}
          options={[
            { value: 'all', label: t('accounts.all') },
            { value: 'active', label: t('accounts.active') },
            { value: 'admin', label: t('role.admin') },
            ...groups
              .filter(({ isDefault }) => !isDefault)
              .map(({ id, name }) => ({ value: id, label: name })),
            { value: 'never', label: t('accounts.never') },
            { value: 'disabled', label: t('people.disabled') },
          ]}
          value={filter}
          onChange={first(setFilter)}
        />
      </div>
      <table className="w-full table-fixed border-collapse text-left text-sm">
        <thead className="border-line border-b text-muted">
          <tr>
            <th className="px-3 py-1" aria-sort={sort === 'name' ? 'ascending' : undefined}>
              <SortHeader active={sort === 'name'} onClick={() => sortBy('name')}>
                {t('accounts.person')}
              </SortHeader>
            </th>
            <th className={cx(WIDE_CELL, 'w-[22%] font-semibold')}>{t('accounts.rights')}</th>
            <th className={cx(WIDE_CELL, 'w-30 font-semibold')}>{t('accounts.bots')}</th>
            <th
              className="w-34 px-3 py-1 min-[900px]:w-46"
              aria-sort={sort === 'seen' ? 'descending' : undefined}
            >
              <SortHeader active={sort === 'seen'} onClick={() => sortBy('seen')}>
                {t('accounts.seen')}
              </SortHeader>
            </th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((account) => {
            const off = account.disabledAt !== null
            return (
              <tr
                key={account.id}
                className="relative border-line border-b last:border-0 hover:bg-hover"
              >
                <td className="px-3 py-2.5">
                  <span className="flex items-center gap-3">
                    <span className={off ? 'opacity-45' : undefined}>
                      <PersonFace id={account.id} name={account.name} size={38} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onOpen(account.id)}
                        className="block max-w-full truncate text-left text-[15px] font-semibold after:absolute after:inset-0"
                      >
                        {account.name}
                        {account.id === me.id && ` (${t('chat.you')})`}
                      </button>
                      <span className="block truncate text-muted">{account.email}</span>
                      <span
                        className={cx(
                          'block truncate min-[900px]:hidden',
                          off ? 'text-danger' : 'text-muted',
                        )}
                      >
                        {rightsOf(account)}
                      </span>
                    </span>
                  </span>
                </td>
                <td className={WIDE_CELL}>
                  <span className={cx('block truncate', off && 'text-danger')}>
                    {rightsOf(account)}
                  </span>
                </td>
                <td className={WIDE_CELL}>{botsOf(account)}</td>
                <td className="px-3 py-2.5 text-muted">
                  {seenLabel(t, locale, account.lastSeenAt)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {view.count === 0 && <p className="py-6 text-center text-muted">{t('accounts.none')}</p>}
      <div className="mt-3 flex items-center justify-end gap-2 text-sm text-muted">
        <p role="status" className="min-w-0 flex-1 px-3">
          {view.last > 0
            ? t('accounts.range', {
                from: view.start + 1,
                to: Math.min(view.start + PAGE_SIZE, view.count),
                count: view.count,
              })
            : t('accounts.count', { count: view.count })}
        </p>
        {view.last > 0 && (
          <>
            <IconButton
              icon="back"
              label={t('accounts.previous')}
              disabled={view.page === 0}
              onClick={() => setPage(view.page - 1)}
            />
            <IconButton
              icon="next"
              label={t('accounts.next')}
              disabled={view.page === view.last}
              onClick={() => setPage(view.page + 1)}
            />
          </>
        )}
      </div>
    </>
  )
}
