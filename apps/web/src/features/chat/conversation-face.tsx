import { moodOf } from '@simple/chat-core'
import type { Conversation, Run } from '@simple/contracts'
import { BotFace, ChannelFace } from '@simple/ui-web'
import { PersonFace } from '../people/person-face'

/** Cuộc nhắn riêng hiện mặt bot hoặc ảnh của người kia, kênh nhóm hiện icon của nhóm. */
export function ConversationFace({
  conversation: { agent, peer, title, look, avatar },
  run,
  size = 44,
}: {
  conversation: Conversation
  run?: Run | undefined
  size?: number
}) {
  if (agent)
    return (
      <BotFace
        color={agent.color}
        shape={agent.shape}
        avatar={agent.avatar}
        mood={moodOf(run)}
        size={size}
      />
    )
  if (peer) return <PersonFace id={peer.id} name={peer.name} size={size} />
  return <ChannelFace name={title} look={look} avatar={avatar} size={size} />
}
