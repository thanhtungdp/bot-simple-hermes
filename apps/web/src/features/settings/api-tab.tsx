import type { ApiKey } from '@simple/contracts'
import { momentLabel } from '@simple/i18n'
import { Button, Icon, Spinner, toast } from '@simple/ui-web'
import { useCallback, useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { CommandLine } from '../setup/command-line'
import { ApiKeyDialog } from './api-key-dialog'
import { Card } from './card'
import { ConfirmDialog } from './confirm-dialog'
import { ConnectSamples } from './connect-samples'

const DOCS = [
  { path: '/docs', key: 'api.docs' },
  { path: '/openapi.json', key: 'api.openapi' },
] as const

function KeyRow({ item, onRevoke }: { item: ApiKey; onRevoke: () => void }) {
  const { t, locale } = useLocale()
  const { name, prefix, lastUsedAt, expiresAt } = item
  const expired = expiresAt !== null && Date.parse(expiresAt) <= Date.now()
  const used = lastUsedAt
    ? t('api.used', { time: momentLabel(lastUsedAt, locale) })
    : t('api.unused')
  const until = expiresAt
    ? t(expired ? 'api.expired' : 'api.until', { time: momentLabel(expiresAt, locale) })
    : t('api.forever')
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-2xl bg-row px-4 py-3">
      <span className={expired ? 'text-danger' : 'text-accent'}>
        <Icon name="key" />
      </span>
      <span className="min-w-0 flex-1 basis-48">
        <span className="block truncate font-semibold">{name}</span>
        <span className="block text-sm text-muted">
          <code>{`simple_${prefix}…`}</code>
        </span>
        <span className="block text-sm text-muted">{`${used} · ${until}`}</span>
      </span>
      <Button variant="quiet" className="text-danger" onClick={onRevoke}>
        {t('api.revoke')}
      </Button>
    </li>
  )
}

/** Cho phần mềm khác nối vào Simple: khóa, MCP và REST API. */
export function ApiTab() {
  const { t } = useLocale()
  const [keys, setKeys] = useState<ApiKey[]>()
  const [error, setError] = useState<unknown>()
  const [creating, setCreating] = useState(false)
  const [revoking, setRevoking] = useState<ApiKey>()
  const load = useCallback(async () => {
    try {
      setKeys((await api.apiKeys()).items.filter(({ revokedAt }) => !revokedAt))
      setError(undefined)
    } catch (failure) {
      setError(failure)
    }
  }, [])
  useEffect(() => void load(), [load])

  return (
    <>
      <Card
        title={t('api.keys')}
        action={
          <Button icon="plus" onClick={() => setCreating(true)}>
            {t('api.create')}
          </Button>
        }
      >
        {error !== undefined && <p className="text-danger">{describeError(t, error)}</p>}
        {!keys && !error && <Spinner />}
        {keys?.length === 0 && <p className="text-muted">{t('api.empty')}</p>}
        <ul className="flex flex-col gap-2">
          {keys?.map((key) => (
            <KeyRow key={key.id} item={key} onRevoke={() => setRevoking(key)} />
          ))}
        </ul>
      </Card>
      <Card title={t('api.mcp')}>
        <div className="flex flex-col gap-4">
          <p className="text-muted">{t('api.mcpLead')}</p>
          <CommandLine>{`${location.origin}/mcp`}</CommandLine>
          <ConnectSamples />
          <p className="text-[13px] text-muted">{t('api.mcpSafe')}</p>
        </div>
      </Card>
      <Card title={t('api.rest')}>
        <p className="mb-3 text-muted">{t('api.restLead')}</p>
        <ul className="flex flex-col gap-2">
          {DOCS.map(({ path, key }) => (
            <li key={path}>
              <a
                href={path}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-13 items-center gap-3 rounded-2xl bg-row px-4 font-semibold hover:bg-hover"
              >
                <span className="min-w-0 flex-1">{t(key)}</span>
                <span className="text-muted">
                  <Icon name="next" size={18} />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </Card>
      {creating && <ApiKeyDialog onClose={() => setCreating(false)} onMade={() => void load()} />}
      {revoking && (
        <ConfirmDialog
          title={t('api.revokeTitle', { name: revoking.name })}
          body={t('api.revokeBody')}
          action={t('api.revoke')}
          danger
          onClose={() => setRevoking(undefined)}
          onConfirm={async () => {
            await api.revokeApiKey(revoking.id)
            setRevoking(undefined)
            await load()
            toast(t('api.revoked'))
          }}
        />
      )}
    </>
  )
}
