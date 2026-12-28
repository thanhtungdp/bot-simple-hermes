import { api, describeError } from '@simple/chat-core'
import type { AgentServer, Machine, MachineInvite } from '@simple/contracts'
import { Button, Dialog, Spinner, TextField, toast } from '@simple/ui-web'
import { type FormEvent, useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { copyText } from '../../lib/copy'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'

const POLL_MS = 2_000

/** Máy đã nối thì đang ở bước nào. */
function stageOf({ version, agents }: Machine) {
  if (version === null) return 'machines.looking' as const
  const hermes = agents.find(({ kind }) => kind === 'hermes')
  if (!hermes) return 'machines.noHermes' as const
  if (hermes.problem === 'outdated') return 'machines.outdated' as const
  return hermes.problem ? ('machines.broken' as const) : null
}

/** Hỏi lại đều đặn, để chạy lệnh xong là màn hình tự chuyển mà không phải bấm gì. */
function useMachine(id: string | undefined) {
  const [machine, setMachine] = useState<Machine>()
  useEffect(() => {
    if (!id) return
    const read = async () => {
      const list = await api.machines().catch(() => undefined)
      const found = list?.items.find((item) => item.id === id)
      if (found) setMachine(found)
    }
    void read()
    const timer = setInterval(read, POLL_MS)
    return () => clearInterval(timer)
  }, [id])
  return machine
}

/** Thêm máy mới, hoặc nối tiếp một máy đã có khi truyền `machine`. */
export function MachineDialog(props: {
  machine?: Machine
  onClose: () => void
  onConnected: (server: AgentServer) => Promise<void>
}) {
  const { t } = useLocale()
  const { onClose, onConnected } = props
  const [name, setName] = useState('')
  const [invite, setInvite] = useState<MachineInvite>()
  const id = invite?.machine.id ?? props.machine?.id
  const machine = useMachine(id) ?? props.machine
  const { busy, error, run } = useTask()
  const linking = useTask()
  const online = machine?.status === 'online'
  const stage = online ? stageOf(machine) : undefined
  const ready = stage === null

  const link = async () => {
    if (!machine) return
    const { server } = await api.connectMachine(machine.id)
    toast(t('machines.connected', { name: server.name }))
    await onConnected(server)
  }
  // Chỉ tự nối một lần, lúc Hermes vừa sẵn sàng.
  useEffect(() => {
    if (ready) void linking.run(link)
  }, [ready])

  const getCommand = () =>
    run(async () => setInvite(await (id ? api.renewMachineCode(id) : api.addMachine(name.trim()))))
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void getCommand()
  }
  const title = machine ? machine.name : t('machines.add')
  return (
    <Dialog open onClose={onClose} title={title} closeLabel={t('common.close')}>
      <div className="flex flex-col gap-4">
        {!id && (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <TextField
              label={t('machines.name')}
              placeholder={t('machines.nameExample')}
              required
              maxLength={80}
              value={name}
              onChange={setName}
            />
            <Button type="submit" loading={busy}>
              {t('machines.next')}
            </Button>
          </form>
        )}
        {id && !online && invite && <Command invite={invite} />}
        {id && !online && (!invite || new Date(invite.expiresAt) < new Date()) && (
          <Button variant="secondary" loading={busy} onClick={() => void getCommand()}>
            {t('machines.renew')}
          </Button>
        )}
        {online && (
          <p role="status" className="flex items-center gap-3">
            {!linking.error && <Spinner />}
            {t(stage ?? 'machines.looking')}
          </p>
        )}
        <FormError
          message={error || linking.error ? describeError(t, error ?? linking.error) : undefined}
        />
        {linking.error !== undefined && linking.error !== null && (
          <Button loading={linking.busy} onClick={() => void linking.run(link)}>
            {t('common.retry')}
          </Button>
        )}
      </div>
    </Dialog>
  )
}

function Command({ invite: { command, expiresAt } }: { invite: MachineInvite }) {
  const { t } = useLocale()
  if (new Date(expiresAt) < new Date()) return <p>{t('machines.expired')}</p>
  return (
    <>
      {/\/\/(localhost|127\.)/.test(command) && (
        <p role="alert" className="text-danger">
          {t('machines.local')}
        </p>
      )}
      <p>{t('machines.run')}</p>
      <pre className="rounded-2xl bg-row p-4 text-[13px] whitespace-pre-wrap wrap-anywhere">
        {command}
      </pre>
      <Button icon="copy" onClick={() => void copyText(t, command, t('machines.copied'))}>
        {t('machines.copy')}
      </Button>
      <p role="status" className="flex items-center gap-3 text-sm text-muted">
        <Spinner />
        {t('machines.waiting')}
      </p>
    </>
  )
}
