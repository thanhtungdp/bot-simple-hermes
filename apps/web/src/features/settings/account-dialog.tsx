import type { Account, PermissionGroup } from '@simple/contracts'
import { Button, Checkbox, Dialog } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'
import { usePreview } from '../../app/preview'
import { api, type SentLink } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { PersonFace } from '../people/person-face'
import { RoleSelect } from './role-select'
import { SecretLink } from './secret-link'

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
  const disabled = account.disabledAt !== null

  const { start } = usePreview()
  const choices = groups.filter(({ isDefault }) => !isDefault)
  const viewAs = () =>
    run(async () => start({ name: account.name, ...(await api.accountAccess(account.id)) }))

  const update = (task: Promise<Account>) =>
    run(async () => {
      onChanged(await task)
      setConfirming(false)
    })
  return (
    <Dialog open onClose={onClose} title={account.name} closeLabel={t('common.close')}>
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
        {!disabled && account.role !== 'owner' && (
          <RoleSelect
            value={account.role}
            disabled={busy}
            onChange={(role) => void update(api.setRole(account.id, role))}
          />
        )}
        {!disabled && account.role === 'member' && choices.length > 0 && (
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
              link.sent
                ? t('people.sentTo', { email: account.email })
                : t('people.passwordLinkHint')
            }
          />
        )}
        <FormError message={error ? describeError(t, error) : undefined} />
        {confirming ? (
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
    </Dialog>
  )
}
