import type { GrantableRole } from '@simple/contracts'
import { Button, Dialog, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { RoleSelect } from './role-select'
import { SecretLink } from './secret-link'

export function InviteDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t } = useLocale()
  const [label, setLabel] = useState('')
  const [role, setRole] = useState<GrantableRole>('member')
  const [url, setUrl] = useState<string>()
  const { busy, error, run } = useTask()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      setUrl((await api.invite(label.trim(), role)).url)
      onDone()
    })
  }
  return (
    <Dialog open onClose={onClose} title={t('people.invite')} closeLabel={t('common.close')}>
      {url ? (
        <SecretLink url={url} hint={t('people.inviteLinkHint')} />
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
          <RoleSelect value={role} onChange={setRole} />
          <FormError message={error ? describeError(t, error) : undefined} />
          <Button type="submit" loading={busy}>
            {t('people.createLink')}
          </Button>
        </form>
      )}
    </Dialog>
  )
}
