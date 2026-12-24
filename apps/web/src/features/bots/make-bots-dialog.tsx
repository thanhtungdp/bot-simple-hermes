import type { AgentServer } from '@simple/contracts'
import { Button, Dialog, Select, Spinner, TextArea } from '@simple/ui-web'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { NewBotRow } from './new-bot-row'
import { useMakeBots } from './use-make-bots'

const EXAMPLES = ['make.example1', 'make.example2', 'make.example3'] as const

/** Chỉ Hermes nối bằng tài khoản dashboard mới cho tạo profile từ xa. */
const canMake = ({ kind }: AgentServer) => kind === 'hermes'

/** Viết một câu, xem lại danh sách, bấm một nút là có đủ bot kèm profile Hermes riêng. */
export function MakeBotsDialog({ request, onClose }: { request?: string; onClose: () => void }) {
  const { t } = useLocale()
  const [servers, setServers] = useState<AgentServer[]>()
  const [error, setError] = useState<unknown>()
  useEffect(() => {
    api.servers().then(({ items }) => setServers(items.filter(canMake)), setError)
  }, [])
  return (
    <Dialog open wide onClose={onClose} title={t('make.title')} closeLabel={t('common.close')}>
      {error !== undefined && <FormError message={describeError(t, error)} />}
      {!servers && !error && <Spinner />}
      {servers?.length === 0 && (
        <div className="flex flex-col items-start gap-4">
          <p className="text-muted">{t('make.needServer')}</p>
          <Link to="/settings/agents" onClick={onClose} className="font-semibold text-accent">
            {t('servers.connect')}
          </Link>
        </div>
      )}
      {servers?.[0] && (
        <MakeBots servers={servers} first={servers[0].id} request={request} onClose={onClose} />
      )}
    </Dialog>
  )
}

function MakeBots(props: {
  servers: AgentServer[]
  first: string
  request: string | undefined
  onClose: () => void
}) {
  const { t, locale } = useLocale()
  const [serverId, setServerId] = useState(props.first)
  const [request, setRequest] = useState(props.request ?? '')
  const [writing, setWriting] = useState(true)
  const existing = useChat((state) => state.agents.length)
  const { bots, change, make, fill, add, remove } = useMakeBots(serverId, existing)
  const drafting = useTask()
  const making = useTask()

  const draft = () =>
    drafting.run(async () => {
      fill((await api.draftBots(serverId, request.trim(), locale)).items)
      setWriting(false)
    })
  // Gõ lệnh kèm yêu cầu trong khung chat thì soạn luôn, không bắt bấm thêm.
  const started = useRef(false)
  useEffect(() => {
    if (started.current || !props.request) return
    started.current = true
    void draft()
  })

  if (writing) {
    return (
      <form
        className="flex flex-col gap-4"
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          void draft()
        }}
      >
        <TextArea
          label={t('make.request')}
          hint={t('make.requestHint')}
          autoFocus
          maxLength={2000}
          value={request}
          onChange={setRequest}
        />
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setRequest(t(key))}
              className="min-h-11 rounded-2xl bg-row px-4 py-2 text-left text-sm hover:bg-hover"
            >
              {t(key)}
            </button>
          ))}
        </div>
        {props.servers.length > 1 && (
          <Select
            label={t('bots.server')}
            options={props.servers.map(({ id, name }) => ({ value: id, label: name }))}
            value={serverId}
            onChange={setServerId}
          />
        )}
        <FormError message={drafting.error ? describeError(t, drafting.error) : undefined} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={drafting.busy} disabled={!request.trim()}>
            {t(drafting.busy ? 'make.drafting' : 'make.draft')}
          </Button>
          <Button
            variant="quiet"
            disabled={drafting.busy}
            onClick={() => {
              add()
              setWriting(false)
            }}
          >
            {t('make.byHand')}
          </Button>
        </div>
      </form>
    )
  }

  const waiting = bots.filter(({ state }) => state !== 'done')
  const finished = bots.length > 0 && waiting.length === 0
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted">{t(finished ? 'make.finished' : 'make.review')}</p>
      <ul className="flex flex-col gap-2">
        {bots.map((bot) => (
          <NewBotRow
            key={bot.id}
            bot={bot}
            locked={making.busy}
            onChange={(next) => change(bot.id, next)}
            onRemove={() => remove(bot.id)}
          />
        ))}
      </ul>
      {finished ? (
        <Button onClick={props.onClose}>{t('make.close')}</Button>
      ) : (
        <>
          <Button
            loading={making.busy}
            disabled={waiting.length === 0 || waiting.some(({ name }) => !name.trim())}
            onClick={() => void making.run(make)}
          >
            {t(making.busy ? 'make.making' : 'make.create', { count: waiting.length })}
          </Button>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="quiet" icon="plus" disabled={making.busy} onClick={add}>
              {t('make.add')}
            </Button>
            <Button variant="quiet" disabled={making.busy} onClick={() => setWriting(true)}>
              {t('make.rewrite')}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
