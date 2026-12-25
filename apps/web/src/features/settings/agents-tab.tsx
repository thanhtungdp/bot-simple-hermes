import { api, describeError } from '@simple/chat-core'
import type { Agent, AgentServer } from '@simple/contracts'
import { BotFace, Button, Icon, Spinner } from '@simple/ui-web'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { MakeBotsDialog } from '../bots/make-bots-dialog'
import { UsageCard } from '../usage/usage-card'
import { Card } from './card'
import { CreateBotDialog } from './create-bot-dialog'
import { EditBotDialog } from './edit-bot-dialog'
import { ServerDialog } from './server-dialog'

type Open =
  | { type: 'connect' }
  | { type: 'reconnect'; server: AgentServer }
  | { type: 'bot' }
  | { type: 'bots' }
  | { type: 'edit'; agent: Agent }

export function AgentsTab() {
  const { t } = useLocale()
  const engine = useEngine()
  const navigate = useNavigate()
  const agents = useChat((state) => state.agents)
  const [servers, setServers] = useState<AgentServer[]>()
  const [error, setError] = useState<unknown>()
  const [open, setOpen] = useState<Open>()

  const load = useCallback(async () => {
    try {
      setServers((await api.servers()).items)
      setError(undefined)
    } catch (failure) {
      setError(failure)
    }
  }, [])
  useEffect(() => void load(), [load])

  const close = () => setOpen(undefined)
  return (
    <>
      <Card
        title={t('servers.title')}
        action={
          <Button icon="plus" onClick={() => setOpen({ type: 'connect' })}>
            {t('servers.connect')}
          </Button>
        }
      >
        {error !== undefined && <p className="text-danger">{describeError(t, error)}</p>}
        {!servers && !error && <Spinner />}
        {servers?.length === 0 && <p className="text-muted">{t('servers.empty')}</p>}
        <ul className="flex flex-col gap-2">
          {servers?.map((server) => (
            <li
              key={server.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl bg-row px-4 py-3"
            >
              <span className="text-accent">
                <Icon name="connect" />
              </span>
              <span className="min-w-0 flex-1 basis-40">
                <span className="block truncate font-semibold">{server.name}</span>
                <span className="block truncate text-sm text-muted">{server.baseUrl}</span>
              </span>
              <Button variant="quiet" onClick={() => setOpen({ type: 'reconnect', server })}>
                {t('servers.reconnect')}
              </Button>
            </li>
          ))}
        </ul>
      </Card>
      <Card
        title={t('bots.title')}
        action={
          <span className="flex flex-wrap gap-2">
            {servers?.some(({ kind }) => kind === 'hermes') && (
              <Button icon="topics" onClick={() => setOpen({ type: 'bots' })}>
                {t('make.title')}
              </Button>
            )}
            <Button
              icon="plus"
              variant="secondary"
              disabled={!servers?.length}
              onClick={() => setOpen({ type: 'bot' })}
            >
              {t('bots.create')}
            </Button>
          </span>
        }
      >
        {agents.length === 0 && (
          <p className="text-muted">{t(servers?.length ? 'bots.empty' : 'bots.needServer')}</p>
        )}
        <ul className="flex flex-col gap-2">
          {agents.map((agent) => (
            <li key={agent.id}>
              <button
                type="button"
                onClick={() => setOpen({ type: 'edit', agent })}
                className="flex w-full items-center gap-3 rounded-2xl bg-row px-4 py-3 text-left hover:bg-hover"
              >
                <BotFace
                  color={agent.color}
                  shape={agent.shape}
                  avatar={agent.avatar}
                  mood={agent.enabled ? 'idle' : 'sleep'}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{agent.name}</span>
                  <span className="block truncate text-sm text-muted">{agent.role}</span>
                </span>
                {(!agent.enabled || agent.access === 'restricted') && (
                  <span className="shrink-0 text-sm text-muted">
                    {t(agent.enabled ? 'bots.restricted' : 'bots.off')}
                  </span>
                )}
                <span className="text-muted">
                  <Icon name="next" size={18} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
      {agents.length > 0 && <UsageCard agents={agents} />}
      {(open?.type === 'connect' || open?.type === 'reconnect') && (
        <ServerDialog
          server={open.type === 'reconnect' ? open.server : undefined}
          onClose={close}
          onDone={async () => {
            await load()
            setOpen(open.type === 'connect' && agents.length === 0 ? { type: 'bot' } : undefined)
          }}
        />
      )}
      {open?.type === 'edit' && (
        <EditBotDialog
          agent={open.agent}
          onClose={close}
          onSaved={() => engine.refreshConversations()}
        />
      )}
      {open?.type === 'bots' && <MakeBotsDialog onClose={close} />}
      {open?.type === 'bot' && servers && (
        <CreateBotDialog
          servers={servers}
          onClose={close}
          onCreated={async (agent) => {
            await engine.refreshConversations()
            navigate(`/c/${await engine.openAgent(agent.id)}`)
          }}
        />
      )}
    </>
  )
}
