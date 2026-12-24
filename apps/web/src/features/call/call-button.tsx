import type { Conversation } from '@simple/contracts'
import { IconButton } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useCall, useStartCall } from './call-provider'
import { canCall } from './call-store'

export function CallButton({
  conversation,
  topicId,
}: {
  conversation: Conversation
  /** Nói trong topic nào thì tin nằm ở topic đó. */
  topicId: string | null
}) {
  const { t } = useLocale()
  const start = useStartCall()
  const busy = useCall((call) => call !== null)
  if (!conversation.agent || !canCall()) return null
  return (
    <IconButton
      icon="phone"
      label={t('call.start', { name: conversation.title })}
      disabled={busy}
      onClick={() => void start(conversation, topicId)}
    />
  )
}
