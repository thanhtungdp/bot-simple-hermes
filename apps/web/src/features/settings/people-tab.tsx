import type { Account, Invite, PermissionGroup } from '@simple/contracts'
import { dayLabel } from '@simple/i18n'
import { Button, cx, Icon, Spinner, toast } from '@simple/ui-web'
import { useCallback, useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { PersonFace } from '../people/person-face'
import { AccountDialog } from './account-dialog'
import { Card } from './card'
import { GroupsCard } from './groups-card'
import { InviteDialog } from './invite-dialog'

const ROW = 'flex min-h-16 w-full items-center gap-3 rounded-2xl bg-row px-4 py-3 text-left'

/** Màn hình hẹp thì vai trò xuống dòng, nhường chỗ cho tên và email. */
const NARROW_ROLE = 'block truncate text-sm min-[600px]:hidden'

/** Thành viên có nhóm quyền thì tên nhóm nói rõ hơn vai trò. */
const groupNames = ({ role, groupIds }: Account, groups: PermissionGroup[]) =>
  role === 'member' && groupIds.length > 0
    ? groups
        .filter(({ id }) => groupIds.includes(id))
        .map(({ name }) => name)
        .join(', ')
    : undefined

function AccountRow({
  account,
  groups,
  onOpen,
}: {
  account: Account
  groups: PermissionGroup[]
  onOpen: () => void
}) {
  const { t } = useLocale()
  const me = useMe()
  const disabled = account.disabledAt !== null
  const canManage = account.manageable
  const role = disabled
    ? t('people.disabled')
    : (groupNames(account, groups) ?? t(`role.${account.role}`))
  return (
    <li>
      <button
        type="button"
        disabled={!canManage}
        onClick={onOpen}
        className={cx(ROW, canManage && 'hover:bg-hover')}
      >
        <span className={disabled ? 'opacity-45' : undefined}>
          <PersonFace id={account.id} name={account.name} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">
            {account.name}
            {account.id === me.id && ` (${t('chat.you')})`}
          </span>
          <span className={cx(NARROW_ROLE, disabled ? 'text-danger' : 'text-muted')}>{role}</span>
          <span className="block truncate text-sm text-muted">{account.email}</span>
        </span>
        <span
          className={cx(
            'shrink-0 text-sm max-[599px]:hidden',
            disabled ? 'text-danger' : 'text-muted',
          )}
        >
          {role}
        </span>
        <span className={cx('text-muted', !canManage && 'invisible')}>
          <Icon name="next" size={18} />
        </span>
      </button>
    </li>
  )
}

export function PeopleTab() {
  const { t, locale } = useLocale()
  const [accounts, setAccounts] = useState<Account[]>()
  const [groups, setGroups] = useState<PermissionGroup[]>([])
  const [invites, setInvites] = useState<Invite[]>([])
  const [error, setError] = useState<unknown>()
  const [inviting, setInviting] = useState(false)
  const [openId, setOpenId] = useState<string>()

  const load = useCallback(async () => {
    try {
      const [result, { items }] = await Promise.all([api.accounts(), api.permissionGroups()])
      setGroups(items)
      setAccounts(result.items)
      setInvites(result.invites)
      setError(undefined)
    } catch (failure) {
      setError(failure)
    }
  }, [])
  useEffect(() => void load(), [load])

  const revoke = async (id: string) => {
    try {
      await api.revokeInvite(id)
    } catch (failure) {
      toast(describeError(t, failure))
    }
    await load()
  }
  const opened = accounts?.find((item) => item.id === openId)
  return (
    <>
      <Card
        title={t('people.title')}
        action={
          <Button icon="plus" onClick={() => setInviting(true)}>
            {t('people.invite')}
          </Button>
        }
      >
        {error !== undefined && <p className="text-danger">{describeError(t, error)}</p>}
        {!accounts && !error && <Spinner />}
        <ul className="flex flex-col gap-2">
          {accounts?.map((account) => (
            <AccountRow
              key={account.id}
              account={account}
              groups={groups}
              onOpen={() => setOpenId(account.id)}
            />
          ))}
        </ul>
      </Card>
      {invites.length > 0 && (
        <Card title={t('people.pending')}>
          <ul className="flex flex-col gap-2">
            {invites.map((item) => (
              <li key={item.id} className={ROW}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{item.label}</span>
                  <span className="block text-sm text-muted">
                    {t(`role.${item.role}`)},{' '}
                    {t('people.expires', { day: dayLabel(item.expiresAt, locale) })}
                  </span>
                </span>
                <Button variant="quiet" onClick={() => revoke(item.id)}>
                  {t('people.revoke')}
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <GroupsCard groups={groups} onChanged={load} />
      {inviting && <InviteDialog onClose={() => setInviting(false)} onDone={() => void load()} />}
      {opened && (
        <AccountDialog
          key={opened.id}
          account={opened}
          groups={groups}
          onClose={() => setOpenId(undefined)}
          onChanged={(next) => {
            setAccounts((list) => list?.map((item) => (item.id === next.id ? next : item)))
            void load()
          }}
        />
      )}
    </>
  )
}
