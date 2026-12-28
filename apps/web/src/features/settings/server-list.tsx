import type { AgentServer, Machine } from '@simple/contracts'
import { Button, Icon } from '@simple/ui-web'
import type { ReactNode } from 'react'
import { useLocale } from '../../app/locale'

function Row(props: {
  icon: 'connect' | 'screen'
  name: string
  detail: string
  children: ReactNode
}) {
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-2xl bg-row px-4 py-3">
      <span className="text-accent">
        <Icon name={props.icon} />
      </span>
      <span className="min-w-0 flex-1 basis-40">
        <span className="block truncate font-semibold">{props.name}</span>
        <span className="block truncate text-sm text-muted">{props.detail}</span>
      </span>
      {props.children}
    </li>
  )
}

/** Các máy tự gọi ra, rồi tới các máy chủ nối bằng địa chỉ. */
export function ServerList(props: {
  servers: AgentServer[]
  machines: Machine[]
  onReconnect: (server: AgentServer) => void
  /** Lấy lệnh mới, hoặc làm nốt phần còn dở của một máy. */
  onContinue: (machine: Machine) => void
  onDisconnect: (machine: Machine) => void
}) {
  const { t } = useLocale()
  const { servers, machines } = props
  const inUse = new Set(servers.map(({ machine }) => machine?.id))
  return (
    <ul className="flex flex-col gap-2">
      {machines.map((machine) => (
        <Row
          key={machine.id}
          icon="screen"
          name={machine.name}
          detail={t(`machines.${machine.status}`)}
        >
          {(machine.status === 'pending' || !inUse.has(machine.id)) && (
            <Button variant="quiet" onClick={() => props.onContinue(machine)}>
              {t('machines.continue')}
            </Button>
          )}
          {(machine.status !== 'pending' || !inUse.has(machine.id)) && (
            <Button variant="quiet" onClick={() => props.onDisconnect(machine)}>
              {t('machines.disconnect')}
            </Button>
          )}
        </Row>
      ))}
      {servers
        .filter(({ machine }) => !machine)
        .map((server) => (
          <Row key={server.id} icon="connect" name={server.name} detail={server.baseUrl}>
            <Button variant="quiet" onClick={() => props.onReconnect(server)}>
              {t('servers.reconnect')}
            </Button>
          </Row>
        ))}
    </ul>
  )
}
