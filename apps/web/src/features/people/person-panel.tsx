import type { Conversation, Person } from '@simple/contracts'
import { IconButton } from '@simple/ui-web'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { QuickActions } from '../room/quick-actions'
import { RoomSections } from '../room/room-sections'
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
    <aside
      aria-label={t('person.info')}
      className="pane flex h-full w-full flex-col overflow-hidden border-line sm:border-l"
    >
      <header className="flex h-16 shrink-0 items-center justify-between pr-2 pl-5">
        <h2 className="font-bold">{t('person.info')}</h2>
        <IconButton icon="close" label={t('common.close')} onClick={onClose} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <div className="flex flex-col items-center gap-1 py-4 text-center">
          <PersonFace id={peer.id} name={peer.name} size={96} />
          <p className="mt-2 text-lg font-bold">{peer.name}</p>
          {title && <p className="text-muted">{title}</p>}
        </div>
        <QuickActions conversation={conversation} />
        <RoomSections conversation={conversation} />
      </div>
    </aside>
  )
}
