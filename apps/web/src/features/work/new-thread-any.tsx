import { IconButton } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { useBots } from './use-bots'
import { useNewThread } from './use-new-thread'

/** Dấu cộng ở đầu danh sách: soạn với bot vừa làm việc gần nhất, đổi bot ngay trong ô soạn. */
export function NewThreadAny() {
  const { t } = useLocale()
  const canWrite = useMe().permissions.includes('chat.write')
  const [bot] = useBots()
  const start = useNewThread()
  if (!bot || !canWrite) return null
  return (
    <IconButton
      icon="plus"
      label={t('work.newThread')}
      onClick={() => void start(bot.conversation?.id, bot.agent.id)}
    />
  )
}
