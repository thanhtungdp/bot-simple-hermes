import { api, describeError } from '@simple/chat-core'
import type { BotChat, BotToken } from '@simple/contracts'
import { momentLabel } from '@simple/i18n'
import { Button, Select, Spinner, TextField, toast } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { copyText } from '../../lib/copy'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { renewWithData } from './data-tools'
import { mcpSample } from './mcp-samples'

const urlOf = (token: string) => `${location.origin}/bot${token}/sendMessage`

/** Dấu nháy đơn trong nội dung phải viết khác đi thì mới dán vào terminal được. */
const quoted = (text: string) => `'${text.replaceAll("'", "'\\''")}'`

/** Chọn nơi nhận rồi chép lệnh mẫu, hoặc gửi thử ngay. */
function Sample({ agentId, token }: { agentId: string; token: string }) {
  const { t } = useLocale()
  const [chats, setChats] = useState<BotChat[]>()
  const [picked, setPicked] = useState<string>()
  const [error, setError] = useState<unknown>()
  const { busy, run } = useTask()
  useEffect(() => {
    api.botChats(agentId).then(({ items }) => setChats(items), setError)
  }, [agentId])
  if (error) return <p className="text-danger">{describeError(t, error)}</p>
  if (!chats) return <Spinner />
  const chat = chats.find(({ id }) => id === picked) ?? chats[0]
  if (!chat) return null
  const text = t('token.sampleText').replaceAll('\\n', '\n')
  const body = JSON.stringify({ chat_id: chat.id, text, parse_mode: 'HTML' }, null, 2)
  const command = `curl ${quoted(urlOf(token))} \\\n  -H 'content-type: application/json' \\\n  -d ${quoted(body)}`
  const test = () =>
    run(async () => {
      const reply = await fetch(urlOf(token), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
      })
      const { ok, description } = await reply.json()
      toast(ok ? t('token.tested', { name: chat.title }) : description)
    })
  return (
    <>
      <Select
        label={t('token.where')}
        hint={t('token.whereHint')}
        options={chats.map(({ id, kind, title }) => ({
          value: id,
          label: kind === 'channel' ? t('token.channel', { name: title }) : title,
        }))}
        value={chat.id}
        onChange={setPicked}
      />
      <div>
        <p className="mb-1 text-sm font-semibold">{t('token.sample')}</p>
        <pre className="max-h-60 overflow-auto rounded-2xl bg-row p-3 text-[12px] whitespace-pre-wrap wrap-anywhere">
          {command.replace(token, `${token.slice(0, 11)}…`)}
        </pre>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          icon="copy"
          onClick={() => void copyText(t, command, t('token.copied'))}
        >
          {t('token.copySample')}
        </Button>
        <Button variant="quiet" loading={busy} onClick={test}>
          {t('token.test')}
        </Button>
      </div>
    </>
  )
}

/** Đoạn cấu hình để bot đọc và ghi các bảng của mục Dữ liệu. */
function DataSample({ token }: { token: string }) {
  const { t } = useLocale()
  const sample = mcpSample('hermes', location.origin, token)
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-sm font-semibold">{t('token.mcp')}</p>
      <p className="text-[13px] text-muted">{t('token.mcpHint')}</p>
      <pre className="w-full overflow-auto rounded-2xl bg-row p-3 text-[12px] whitespace-pre-wrap wrap-anywhere">
        {sample.replace(token, `${token.slice(0, 11)}…`)}
      </pre>
      <Button
        variant="secondary"
        icon="copy"
        onClick={() => void copyText(t, sample, t('token.copied'))}
      >
        {t('token.copySample')}
      </Button>
    </div>
  )
}

export function BotTokenCard({ agentId }: { agentId: string }) {
  const { t, locale } = useLocale()
  const [current, setCurrent] = useState<BotToken | null>()
  const [asking, setAsking] = useState<'renew' | 'revoke'>()
  const { busy, error, run } = useTask()
  const [loadError, setLoadError] = useState<unknown>()
  useEffect(() => {
    api.botToken(agentId).then(({ token }) => setCurrent(token), setLoadError)
  }, [agentId])

  const issue = () =>
    run(async () => {
      setCurrent(await renewWithData(agentId))
      setAsking(undefined)
    })
  const revoke = () =>
    run(async () => {
      // Mã mất hiệu lực thì công cụ dữ liệu cũng ngừng, nên gỡ luôn cho sạch.
      await api.disconnectDataTools(agentId).catch(() => {})
      await api.revokeBotToken(agentId)
      setCurrent(null)
      setAsking(undefined)
    })
  const failure = error ?? loadError
  const problem = <FormError message={failure ? describeError(t, failure) : undefined} />
  if (current === undefined) return failure ? problem : <Spinner />
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[13px] text-muted">{t('token.lead')}</p>
      {problem}
      {!current && (
        <Button icon="key" variant="secondary" loading={busy} onClick={issue}>
          {t('token.create')}
        </Button>
      )}
      {current && (
        <>
          <TextField
            label="Token"
            hint={
              current.lastUsedAt
                ? t('token.used', { time: momentLabel(current.lastUsedAt, locale) })
                : t('token.unused')
            }
            readOnly
            value={current.token}
            onChange={() => {}}
            onFocus={(event) => event.currentTarget.select()}
          />
          <Button icon="copy" onClick={() => void copyText(t, current.token, t('token.copied'))}>
            {t('token.copy')}
          </Button>
          <Sample agentId={agentId} token={current.token} />
          <DataSample token={current.token} />
          {asking ? (
            <div className="flex flex-col gap-3 rounded-2xl bg-danger-soft p-4">
              <p>{t(`token.${asking}Body`)}</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="danger"
                  loading={busy}
                  onClick={asking === 'renew' ? issue : revoke}
                >
                  {t(`token.${asking}`)}
                </Button>
                <Button variant="quiet" onClick={() => setAsking(undefined)}>
                  {t('common.cancel')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button variant="quiet" onClick={() => setAsking('renew')}>
                {t('token.renew')}
              </Button>
              <Button variant="quiet" className="text-danger" onClick={() => setAsking('revoke')}>
                {t('token.revoke')}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
