import type { Colleague } from '@simple/contracts'
import { PersonFace } from './person-face'
import { useOpenPerson } from './use-open-person'

/** Một người trong danh bạ, bấm vào là nhắn riêng. */
export function PersonRow({ person, onOpened }: { person: Colleague; onOpened?: () => void }) {
  const openPerson = useOpenPerson()
  const open = async () => {
    await openPerson(person.id)
    onOpened?.()
  }
  return (
    <button
      type="button"
      onClick={open}
      className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left hover:bg-hover"
    >
      <PersonFace id={person.id} name={person.name} size={44} />
      <span className="min-w-0">
        <span className="block truncate font-semibold">{person.name}</span>
        {person.title && <span className="block truncate text-sm text-muted">{person.title}</span>}
      </span>
    </button>
  )
}
