import type { WorkBot } from '@simple/chat-core'
import { useAct } from '../../lib/act'
import { useGo } from '../../lib/go'
import { useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { IconButton } from '../../ui/button'
import { useBots } from './use-work'

/** Dấu cộng mở thẳng ô soạn thread mới với một bot. Chưa từng nhắn thì tạo cuộc nhắn riêng trước. */
export function NewThreadButton({ bot, label }: { bot: WorkBot; label: string }) {
  const engine = useEngine()
  const go = useGo()
  const act = useAct()
  if (!useMe().permissions.includes('chat.write')) return null
  const { conversation, agent } = bot
  const press = async () => go.newThread(conversation?.id ?? (await engine.openAgent(agent.id)))
  return <IconButton icon="plus" label={label} onPress={() => act(press)} />
}

/** Dấu cộng ở đầu danh sách: soạn với bot vừa làm việc gần nhất, đổi bot ngay trong ô soạn. */
export function NewThreadAny() {
  const { t } = useLocale()
  const [bot] = useBots()
  return bot ? <NewThreadButton bot={bot} label={t('work.newThread')} /> : null
}
