import { Button, TextField, toast } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../app/locale'
import { OrganizationLogo, useOrganization } from '../../app/organization'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { Card } from './card'
import { ImageField } from './image-field'

const LOGO_PX = 512

export function OrganizationCard() {
  const { t } = useLocale()
  const { organization, keep } = useOrganization()
  const [name, setName] = useState(organization.name)
  const { busy, error, run } = useTask()

  const save = async (change: { name?: string; logo?: string | null }) => {
    keep(await api.updateOrganization(change))
    toast(t('common.saved'))
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(() => save({ name: name.trim() }))
  }
  return (
    <Card lead title={t('organization.title')}>
      <div className="flex flex-col gap-6">
        <ImageField
          label={t('organization.logo')}
          hint={t('organization.logoHint')}
          maxPx={LOGO_PX}
          hasImage={organization.logo !== null}
          onSave={(logo) => save({ logo })}
          preview={
            <span className="rounded-2xl border border-line p-2">
              <OrganizationLogo size={72} />
            </span>
          }
        />
        <form onSubmit={submit} className="flex flex-col gap-4">
          <TextField
            label={t('organization.name')}
            hint={t('organization.nameHint')}
            autoComplete="organization"
            maxLength={80}
            value={name}
            onChange={setName}
          />
          <FormError message={error ? describeError(t, error) : undefined} />
          <Button type="submit" loading={busy} className="self-start max-[599px]:self-stretch">
            {t('common.save')}
          </Button>
        </form>
      </div>
    </Card>
  )
}
