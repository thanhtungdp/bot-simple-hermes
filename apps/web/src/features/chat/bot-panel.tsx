import { activeRun, moodOf, runLabel } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { BotFace } from '@simple/ui-web'
import { lazy, Suspense, useState } from 'react'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { RoomPanel } from '../room/room-panel'
import { BotSetup } from '../setup/bot-setup'
import { TopicSwitch } from '../topics/topic-section'

const EditBotDialog = lazy(async () => ({
  default: (await import('../settings/edit-bot-dialog')).EditBotDialog,
}))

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
  const manages = useMe().permissions.includes('agents.manage')
  const engine = useEngine()
  const full = useChat((state) => state.agents.find((item) => item.id === agent?.id))
  const [editing, setEditing] = useState(false)
  if (!agent) return null
  return (
    <>
      <RoomPanel
        title={t('chat.info')}
        conversation={conversation}
        face={
          <BotFace
            color={agent.color}
            shape={agent.shape}
            avatar={agent.avatar}
            mood={moodOf(active)}
            size={52}
          />
        }
        name={agent.name}
        detail={agent.role}
        aside={
          <span className="shrink-0 rounded-full bg-secondary px-3 py-1 text-[13px] font-semibold text-accent">
            {t(active ? runLabel(active) : 'run.idle')}
          </span>
        }
        onClose={onClose}
        onSettings={manages && full ? () => setEditing(true) : undefined}
      >
        <TopicSwitch conversation={conversation} />
        <BotSetup key={agent.id} agentId={agent.id} />
      </RoomPanel>
      {editing && full && (
        <Suspense>
          <EditBotDialog
            agent={full}
            onClose={() => setEditing(false)}
            onSaved={() => engine.refreshConversations()}
          />
        </Suspense>
      )}
    </>
  )
}
