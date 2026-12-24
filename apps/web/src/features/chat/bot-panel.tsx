import type { Conversation } from '@simple/contracts'
import { BotFace } from '@simple/ui-web'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { RoomPanel } from '../room/room-panel'
import { BotSetup } from '../setup/bot-setup'
import { TopicSwitch } from '../topics/topic-section'
import { moodOf } from './bot-status'
import { activeRun } from './timeline'

export function BotPanel({
  conversation,
  onClose,
}: {
  conversation: Conversation
  onClose: () => void
}) {
  const { t } = useLocale()
  const { id, agent } = conversation
  const active = useChat((state) => activeRun(state.runs[id]))
  if (!agent) return null
  return (
    <RoomPanel
      title={t('chat.info')}
      conversation={conversation}
      face={<BotFace color={agent.color} shape={agent.shape} mood={moodOf(active)} size={52} />}
      name={agent.name}
      detail={agent.role}
      aside={
        <span className="shrink-0 rounded-full bg-secondary px-3 py-1 text-[13px] font-semibold text-accent">
          {t(active ? `run.${active.status}` : 'run.idle')}
        </span>
      }
      onClose={onClose}
    >
      <TopicSwitch conversation={conversation} />
      <BotSetup key={agent.id} agentId={agent.id} />
    </RoomPanel>
  )
}
