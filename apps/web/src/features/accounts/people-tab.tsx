import type { Account, Invite, PermissionGroup } from '@simple/contracts'
import { dayLabel } from '@simple/i18n'
import { Button, Spinner, Tabs, toast } from '@simple/ui-web'
import { useCallback, useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { Card } from '../settings/card'
import { AccountDialog } from './account-dialog'
import { AccountsTable } from './accounts-table'
import { GroupsCard } from './groups-card'
import { InviteDialog } from './invite-dialog'
import { LogDialog } from './log-dialog'

const ROW = 'flex min-h-16 w-full items-center gap-3 rounded-2xl bg-row px-4 py-3 text-left'

export function PeopleTab() {
  const { t, locale } = useLocale()
  const [accounts, setAccounts] = useState<Account[]>()
  const [groups, setGroups] = useState<PermissionGroup[]>([])
  const [invites, setInvites] = useState<Invite[]>([])
  const [error, setError] = useState<unknown>()
  const [inviting, setInviting] = useState(false)
  const [openId, setOpenId] = useState<string>()
  const [logOpen, setLogOpen] = useState(false)
  const [tab, setTab] = useState<'people' | 'groups'>('people')
  const canAudit = useMe().permissions.includes('audit.read')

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
  const people = (
    <div className="flex flex-col gap-5">
      <Card
        title={t('people.title')}
        action={
          <span className="flex flex-wrap gap-2">
            {canAudit && (
              <Button icon="clock" variant="secondary" onClick={() => setLogOpen(true)}>
                {t('history.title')}
              </Button>
            )}
            <Button icon="plus" onClick={() => setInviting(true)}>
              {t('people.invite')}
            </Button>
          </span>
        }
      >
        {error !== undefined && <p className="text-danger">{describeError(t, error)}</p>}
        {!accounts && !error && <Spinner />}
        {accounts && <AccountsTable accounts={accounts} groups={groups} onOpen={setOpenId} />}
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
    </div>
  )
  return (
    <>
      <div>
        <Tabs
          label={t('people.title')}
          value={tab}
          onChange={setTab}
          items={[
            { value: 'people', label: t('people.title'), content: people },
            {
              value: 'groups',
              label: t('groups.title'),
              content: <GroupsCard groups={groups} onChanged={load} />,
            },
          ]}
        />
      </div>
      {logOpen && <LogDialog onClose={() => setLogOpen(false)} />}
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
