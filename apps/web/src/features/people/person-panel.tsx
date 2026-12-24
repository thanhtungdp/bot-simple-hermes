import type { Conversation, Person } from '@simple/contracts'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { RoomPanel } from '../room/room-panel'
import { PersonFace } from './person-face'

export function PersonPanel({
  conversation,
  peer,
  onClose,
}: {
  conversation: Conversation
  peer: Person
  onClose: () => void
}) {
  const { t } = useLocale()
  const title = useChat((state) => state.people[peer.id]?.title)
  return (
    <RoomPanel
      title={t('person.info')}
      conversation={conversation}
      face={<PersonFace id={peer.id} name={peer.name} size={52} />}
      name={peer.name}
      detail={title || undefined}
      onClose={onClose}
    />
  )
}
