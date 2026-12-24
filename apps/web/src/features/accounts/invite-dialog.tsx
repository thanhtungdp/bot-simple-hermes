import type { GrantableRole } from '@simple/contracts'
import { Button, Dialog, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useOrganization } from '../../app/organization'
import { api, type SentLink } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { SecretLink } from '../settings/secret-link'
import { RoleSelect } from './role-select'

export function InviteDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t } = useLocale()
  const [label, setLabel] = useState('')
  const [role, setRole] = useState<GrantableRole>('member')
  const [email, setEmail] = useState('')
  const [link, setLink] = useState<SentLink>()
  const { mail } = useOrganization().organization
  const { busy, error, run } = useTask()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      setLink(await api.invite({ label: label.trim(), email: email.trim() || undefined, role }))
      onDone()
    })
  }
  return (
    <Dialog open onClose={onClose} title={t('people.invite')} closeLabel={t('common.close')}>
      {link ? (
        <SecretLink
          url={link.url}
          hint={link.sent ? t('people.sentTo', { email }) : t('people.inviteLinkHint')}
        />
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <TextField
            label={t('people.inviteWho')}
            hint={t('people.inviteWhoHint')}
            required
            maxLength={80}
            value={label}
            onChange={setLabel}
          />
          {mail && (
            <TextField
              label={t('people.inviteEmail')}
              hint={t('people.inviteEmailHint')}
              type="email"
              value={email}
              onChange={setEmail}
            />
          )}
          <RoleSelect value={role} onChange={setRole} />
          <FormError message={error ? describeError(t, error) : undefined} />
          <Button type="submit" loading={busy}>
            {t(email ? 'people.sendInvite' : 'people.createLink')}
          </Button>
        </form>
      )}
    </Dialog>
  )
}
