import type { AgentServer } from '@simple/contracts'
import { Button, Dialog, Select, TextField, toast } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../app/locale'
import { api, type ServerLogin } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { PasswordField } from '../auth/password-field'

const DEFAULT_LIMIT = 10

/** Nối máy chủ mới, hoặc đăng nhập lại máy chủ đã có khi truyền `server`. */
export function ServerDialog({
  server,
  onClose,
  onDone,
}: {
  server: AgentServer | undefined
  onClose: () => void
  onDone: () => Promise<void>
}) {
  const { t } = useLocale()
  const [method, setMethod] = useState<ServerLogin['method']>(
    server?.kind === 'hermes-api' ? 'key' : 'password',
  )
  const [name, setName] = useState('Hermes')
  const [baseUrl, setBaseUrl] = useState('')
  const [username, setUsername] = useState('')
  const [secret, setSecret] = useState('')
  const { busy, error, run } = useTask()
  const byPassword = method === 'password'

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const login: ServerLogin = byPassword
        ? { method, username: username.trim(), password: secret }
        : { method, key: secret.trim() }
      if (server) await api.reconnectServer(server.id, login)
      else {
        const input = { name: name.trim(), baseUrl: baseUrl.trim(), login }
        await api.connectServer({ ...input, maxConcurrentRuns: DEFAULT_LIMIT })
      }
      toast(t('servers.connected'))
      await onDone()
    })
  }
  const title = server ? t('servers.reconnectTitle', { name: server.name }) : t('servers.connect')
  return (
    <Dialog open onClose={onClose} title={title} closeLabel={t('common.close')}>
      <form onSubmit={submit} autoComplete="off" className="flex flex-col gap-4">
        {!server && (
          <>
            <Select
              label={t('servers.method')}
              options={[
                { value: 'password', label: t('servers.viaDashboard') },
                { value: 'key', label: t('servers.viaKey') },
              ]}
              value={method}
              onChange={setMethod}
            />
            <TextField
              label={t('servers.url')}
              hint={t(byPassword ? 'servers.urlHint' : 'servers.urlKeyHint')}
              type="url"
              required
              placeholder="https://"
              value={baseUrl}
              onChange={setBaseUrl}
            />
            <TextField
              label={t('servers.name')}
              required
              maxLength={80}
              value={name}
              onChange={setName}
            />
          </>
        )}
        {byPassword && (
          <TextField
            label={t('servers.username')}
            autoComplete="off"
            required
            value={username}
            onChange={setUsername}
          />
        )}
        <PasswordField
          label={t(byPassword ? 'servers.password' : 'servers.key')}
          hint={t(byPassword ? 'servers.passwordHint' : 'servers.keyHint')}
          autoComplete="off"
          required
          value={secret}
          onChange={setSecret}
        />
        <FormError message={error ? describeError(t, error) : undefined} />
        <Button type="submit" loading={busy}>
          {server ? t('servers.reconnect') : t('servers.connect')}
        </Button>
      </form>
    </Dialog>
  )
}
