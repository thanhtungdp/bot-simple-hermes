import type { AgentServer } from '@simple/contracts'
import { Dialog } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { ServerForm } from './server-form'

export function ServerDialog(props: {
  server: AgentServer | undefined
  onClose: () => void
  onDone: () => Promise<void>
}) {
  const { t } = useLocale()
  const { server, onClose, onDone } = props
  const title = server ? t('servers.reconnectTitle', { name: server.name }) : t('servers.connect')
  return (
    <Dialog open onClose={onClose} title={title} closeLabel={t('common.close')}>
      <ServerForm server={server} onDone={onDone} />
    </Dialog>
  )
}
