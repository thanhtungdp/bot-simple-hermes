import { api, describeError } from '@simple/chat-core'
import { Button, Icon, Spinner, toast } from '@simple/ui-web'
import { useCallback, useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'

/** Bot cần có mã riêng trước, vì Hermes gọi ngược lại Simple ngay trong lúc nối. */
export async function connectData(agentId: string): Promise<number> {
  const { token } = await api.botToken(agentId)
  if (!token) await api.issueBotToken(agentId)
  return (await api.connectDataTools(agentId)).tools
}

/** Đổi mã xong thì bot đang giữ mã cũ, nên nối lại giúp nếu trước đó đã nối. */
export async function renewWithData(agentId: string) {
  const before = await api.dataTools(agentId).catch(() => undefined)
  const { token } = await api.issueBotToken(agentId)
  if (before?.connected) await api.connectDataTools(agentId)
  return token
}

type State = Awaited<ReturnType<typeof api.dataTools>>

function useDataTools(agentId: string) {
  const { t } = useLocale()
  const [state, setState] = useState<State>()
  const [failure, setFailure] = useState<unknown>()
  const { busy, error, run } = useTask()
  const load = useCallback(
    () =>
      api.dataTools(agentId).then(
        (next) => {
          setState(next)
          setFailure(undefined)
        },
        (problem) => setFailure(problem),
      ),
    [agentId],
  )
  useEffect(() => void load(), [load])
  const connect = () =>
    run(async () => {
      const count = await connectData(agentId)
      toast(t('dataTools.done', { count }))
      await load()
    })
  const disconnect = () =>
    run(async () => {
      await api.disconnectDataTools(agentId)
      await load()
    })
  const problem = error ?? failure
  return {
    state,
    busy,
    problem: problem ? describeError(t, problem) : undefined,
    connect,
    disconnect,
  }
}

/** Trong cài đặt của bot: một nút là bot dùng được mục Dữ liệu. */
export function DataToolsCard({ agentId }: { agentId: string }) {
  const { t } = useLocale()
  const { state, busy, problem, connect, disconnect } = useDataTools(agentId)
  if (!state) return problem ? <FormError message={problem} /> : <Spinner />
  if (!state.supported) return <p className="text-[13px] text-muted">{t('dataTools.manual')}</p>
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-[13px] text-muted">{t('dataTools.lead')}</p>
      {state.connected && (
        <p className="flex items-center gap-2 font-semibold">
          <span className="text-accent">
            <Icon name="check" size={18} />
          </span>
          {t('dataTools.on')}
        </p>
      )}
      <FormError message={problem} />
      <div className="flex flex-wrap gap-2">
        <Button
          icon="table"
          variant={state.connected ? 'secondary' : 'primary'}
          loading={busy}
          onClick={() => void connect()}
        >
          {t(
            busy
              ? 'dataTools.connecting'
              : state.connected
                ? 'dataTools.again'
                : 'dataTools.connect',
          )}
        </Button>
        {state.connected && (
          <Button variant="quiet" disabled={busy} onClick={() => void disconnect()}>
            {t('dataTools.disconnect')}
          </Button>
        )}
      </div>
      {state.connected && <p className="text-[13px] text-muted">{t('dataTools.fresh')}</p>}
    </div>
  )
}

/** Cạnh bot vừa được cấp quyền: cấp xong mà chưa nối thì bot vẫn chưa dùng được. */
export function DataToolsLine({ agentId }: { agentId: string }) {
  const { t } = useLocale()
  const { state, busy, problem, connect } = useDataTools(agentId)
  if (!state && !problem) return null
  if (state?.connected) {
    return (
      <p className="flex items-center gap-1.5 pb-2 text-[13px] text-muted">
        <Icon name="check" size={16} />
        {t('dataTools.on')}
      </p>
    )
  }
  return (
    <div className="flex flex-col items-start gap-2 pb-3">
      <p className="text-[13px] text-muted">
        {problem ?? t(state?.supported ? 'dataTools.off' : 'dataTools.manual')}
      </p>
      {state?.supported && (
        <Button icon="table" variant="secondary" loading={busy} onClick={() => void connect()}>
          {t(busy ? 'dataTools.connecting' : 'dataTools.connect')}
        </Button>
      )}
    </div>
  )
}
