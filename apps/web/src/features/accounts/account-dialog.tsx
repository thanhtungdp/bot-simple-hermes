import type { Account, PermissionGroup } from '@simple/contracts'
import { Button, Checkbox, Dialog, type TabItem, Tabs, toast } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'
import { usePreview } from '../../app/preview'
import { useMe } from '../../app/session'
import { api, type SentLink } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { PersonFace } from '../people/person-face'
import { SecretLink } from '../settings/secret-link'
import { AccountBots } from './account-bots'
import { AuditList } from './audit-list'
import { RoleSelect } from './role-select'
import { SignInList } from './sign-in-list'

type Tab = 'rights' | 'bots' | 'signIns' | 'log'

export function AccountDialog({
  account,
  groups,
  onClose,
  onChanged,
}: {
  account: Account
  groups: PermissionGroup[]
  onClose: () => void
  onChanged: (account: Account) => void
}) {
  const { t } = useLocale()
  const [link, setLink] = useState<SentLink>()
  const [confirming, setConfirming] = useState(false)
  const { busy, error, run } = useTask()
  const [tab, setTab] = useState<Tab>('rights')
  const canAudit = useMe().permissions.includes('audit.read')
  const disabled = account.disabledAt !== null

  const { start } = usePreview()
  const choices = groups.filter(({ isDefault }) => !isDefault)
  const viewAs = () =>
    run(async () => start({ name: account.name, ...(await api.accountAccess(account.id)) }))

  const signOut = () =>
    run(async () => {
      await api.signOutEverywhere(account.id)
      toast(t('accounts.signedOut', { name: account.name }))
    })

  const update = (task: Promise<Account>) =>
    run(async () => {
      onChanged(await task)
      setConfirming(false)
    })
  const rights = (
    <div className="flex flex-col gap-5">
      {!disabled && account.manageable && account.role !== 'owner' && (
        <RoleSelect
          value={account.role}
          disabled={busy}
          onChange={(role) => void update(api.setRole(account.id, role))}
        />
      )}
      {!disabled && account.manageable && account.role === 'member' && choices.length > 0 && (
        <fieldset disabled={busy}>
          <legend className="text-sm font-semibold">{t('groups.title')}</legend>
          {choices.map(({ id, name }) => (
            <Checkbox
              key={id}
              label={name}
              checked={account.groupIds.includes(id)}
              onChange={(on) =>
                void update(
                  api.setGroups(
                    account.id,
                    on
                      ? [...account.groupIds, id]
                      : account.groupIds.filter((groupId) => groupId !== id),
                  ),
                )
              }
            />
          ))}
        </fieldset>
      )}
      {link && (
        <SecretLink
          url={link.url}
          hint={
            link.sent ? t('people.sentTo', { email: account.email }) : t('people.passwordLinkHint')
          }
        />
      )}
      <FormError message={error ? describeError(t, error) : undefined} />
      {!account.manageable ? null : confirming ? (
        <div className="flex flex-col gap-3 rounded-2xl bg-danger-soft p-4">
          <p>{t('people.disableConfirm', { name: account.name })}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="danger"
              loading={busy}
              onClick={() => update(api.setDisabled(account.id, true))}
            >
              {t('people.disable')}
            </Button>
            <Button variant="quiet" onClick={() => setConfirming(false)}>
              {t('common.cancel')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {disabled ? (
            <Button loading={busy} onClick={() => update(api.setDisabled(account.id, false))}>
              {t('people.enable')}
            </Button>
          ) : (
            <>
              <Button variant="secondary" icon="eye" disabled={busy} onClick={viewAs}>
                {t('groups.preview')}
              </Button>
              {!link && (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => run(async () => setLink(await api.passwordLink(account.id)))}
                >
                  {t('people.resetPassword')}
                </Button>
              )}
              <Button variant="secondary" disabled={busy} onClick={signOut}>
                {t('accounts.signOut')}
              </Button>
              <Button
                variant="quiet"
                className="text-danger"
                disabled={busy}
                onClick={() => setConfirming(true)}
              >
                {t('people.disable')}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  )
  const tabs: TabItem<Tab>[] = [
    { value: 'rights', label: t('accounts.tabRights'), content: rights },
  ]
  if (!disabled) {
    tabs.push({
      value: 'bots',
      label: t('accounts.tabBots'),
      content: (
        <>
          <AccountBots
            account={account}
            groups={groups}
            busy={busy}
            onChange={(agentId, allowed) =>
              void update(api.setAccountAgent(account.id, agentId, allowed))
            }
          />
          <FormError message={error ? describeError(t, error) : undefined} />
        </>
      ),
    })
  }
  if (canAudit) {
    tabs.push(
      {
        value: 'signIns',
        label: t('accounts.tabSignIns'),
        content: <SignInList userId={account.id} />,
      },
      { value: 'log', label: t('accounts.tabLog'), content: <AuditList userId={account.id} /> },
    )
  }
  return (
    <Dialog open wide onClose={onClose} title={account.name} closeLabel={t('common.close')}>
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <PersonFace id={account.id} name={account.name} size={56} />
          <div className="min-w-0">
            <p className="truncate">{account.email}</p>
            {(account.title || account.phone) && (
              <p className="truncate text-sm text-muted">
                {[account.title, account.phone].filter(Boolean).join(', ')}
              </p>
            )}
            <p className={disabled ? 'text-danger' : 'text-muted'}>
              {t(disabled ? 'people.disabled' : `role.${account.role}`)}
            </p>
          </div>
        </div>
        <Tabs label={t('accounts.tabs')} items={tabs} value={tab} onChange={setTab} />
      </div>
    </Dialog>
  )
}
