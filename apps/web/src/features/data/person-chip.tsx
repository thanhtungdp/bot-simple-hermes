import { BotFace } from '@simple/ui-web'
import { useChat } from '../../app/chat-provider'
import { PersonFace } from '../people/person-face'
import { useNameOf } from './use-data'

/** Người hoặc bot, kèm ảnh nhỏ. */
export function PersonChip({ id }: { id: string }) {
  const bot = useChat((state) => state.agents.find((agent) => agent.id === id))
  const name = useNameOf()(id) ?? '…'
  return (
    <span className="flex min-w-0 items-center gap-2">
      {bot ? (
        <BotFace color={bot.color} shape={bot.shape} avatar={bot.avatar} size={24} />
      ) : (
        <PersonFace id={id} name={name} size={24} />
      )}
      <span className="truncate">{name}</span>
    </span>
  )
}
