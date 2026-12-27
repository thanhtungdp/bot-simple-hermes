import { api, describeError } from '@simple/chat-core'
import type { Permission } from '@simple/contracts'
import { Button, Checkbox, Dialog, Select, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { Section } from '../room/section'
import { ConnectSamples } from './connect-samples'
import { SecretLink } from './secret-link'

/** Việc thường ngày, dùng được cả qua MCP. */
const COMMON = [
  'chat.read',
  'chat.write',
  'agents.use',
  'channels.create',
  'data.read',
  'data.write',
  'data.build',
  'data.export',
  'chart.edit',
] as const
/** Quyền quản trị, chỉ dùng được qua REST API. */
const ADMIN = [
  'audit.read',
  'agents.manage',
  'users.manage',
  'approvals.decide',
  'webhooks.manage',
] as const
const DAYS = ['30', '90', '365', '0'] as const

export function ApiKeyDialog({ onClose, onMade }: { onClose: () => void; onMade: () => void }) {
  const { t } = useLocale()
  const mine = useMe().permissions
  const [name, setName] = useState('')
  const [days, setDays] = useState<(typeof DAYS)[number]>('90')
  const [permissions, setPermissions] = useState<Permission[]>(['chat.read', 'chat.write'])
  const [token, setToken] = useState<string>()
  const { busy, error, run } = useTask()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const expiresInDays = Number(days) || undefined
      const made = await api.createApiKey({ name: name.trim(), permissions, expiresInDays })
      setToken(made.token)
      onMade()
    })
  }
  const choices = (names: readonly (typeof COMMON | typeof ADMIN)[number][]) =>
    names
      .filter((permission) => mine.includes(permission))
      .map((permission) => (
        <Checkbox
          key={permission}
          label={t(`api.can.${permission}`)}
          checked={permissions.includes(permission)}
          onChange={(on) =>
            setPermissions((now) =>
              on ? [...now, permission] : now.filter((item) => item !== permission),
            )
          }
        />
      ))
  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title={token ? t('api.made', { name: name.trim() }) : t('api.create')}
      closeLabel={t('common.close')}
    >
      {token ? (
        <div className="flex flex-col gap-6">
          <SecretLink
            url={token}
            label={t('api.key')}
            copyLabel={t('api.copyKey')}
            copied={t('api.copied')}
            hint={t('api.once')}
          />
          <div>
            <h3 className="mb-3 font-semibold">{t('api.howTo')}</h3>
            <ConnectSamples apiKey={token} />
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <TextField
            label={t('api.name')}
            placeholder={t('api.nameExample')}
            required
            maxLength={80}
            value={name}
            onChange={setName}
          />
          <fieldset>
            <legend className="mb-1 text-sm font-semibold">{t('api.permissions')}</legend>
            {choices(COMMON)}
          </fieldset>
          <Section title={t('api.adminPermissions')} icon="shield">
            <p className="mb-1 text-[13px] text-muted">{t('api.adminHint')}</p>
            {choices(ADMIN)}
          </Section>
          <Select
            label={t('api.expires')}
            options={DAYS.map((value) => ({ value, label: t(`api.days.${value}`) }))}
            value={days}
            onChange={setDays}
          />
          <FormError message={error ? describeError(t, error) : undefined} />
          <Button type="submit" loading={busy} disabled={permissions.length === 0}>
            {t('api.create')}
          </Button>
        </form>
      )}
    </Dialog>
  )
}
