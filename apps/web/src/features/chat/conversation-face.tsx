import type { Conversation, Run } from '@simple/contracts'
import { BotFace, Icon } from '@simple/ui-web'
import { PersonFace } from '../people/person-face'
import { moodOf } from './bot-status'

/** Cuộc nhắn riêng hiện mặt bot hoặc ảnh của người kia, kênh nhóm hiện biểu tượng nhiều người. */
export function ConversationFace({
  conversation: { agent, peer },
  run,
  size = 44,
}: {
  conversation: Conversation
  run?: Run | undefined
  size?: number
}) {
  if (agent)
    return <BotFace color={agent.color} shape={agent.shape} mood={moodOf(run)} size={size} />
  if (peer) return <PersonFace id={peer.id} name={peer.name} size={size} />
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-[32%] bg-secondary text-accent"
      style={{ width: size, height: size }}
    >
      <Icon name="users" size={size * 0.5} />
    </span>
  )
}
