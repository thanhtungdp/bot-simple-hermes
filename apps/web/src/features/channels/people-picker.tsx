import { api, describeError } from '@simple/chat-core'
import type { Agent, Person } from '@simple/contracts'
import { searchKey } from '@simple/i18n'
import { BotFace, Checkbox, Spinner, TextField } from '@simple/ui-web'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { PersonFace } from '../people/person-face'

export interface Picked {
  users: string[]
  agents: string[]
}
export const NOBODY: Picked = { users: [], agents: [] }

const SEARCH_FROM = 8
const NONE: ReadonlySet<string> = new Set()

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((item) => item !== id) : [...list, id]

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  )
}

/** Chọn người và bot để đưa vào kênh. `present` là những ai đã ở trong đó. */
export function PeoplePicker({
  value,
  onChange,
  present = NONE,
}: {
  value: Picked
  onChange: (value: Picked) => void
  present?: ReadonlySet<string>
}) {
  const { t } = useLocale()
  const me = useMe()
  const allAgents = useChat((state) => state.agents)
  const [people, setPeople] = useState<Person[]>()
  const [error, setError] = useState<unknown>()
  const [search, setSearch] = useState('')

  useEffect(() => {
    api.people().then(({ items }) => setPeople(items), setError)
  }, [])

  const key = searchKey(search.trim())
  const matches = ({ id, name }: Person | Agent) =>
    !present.has(id) && id !== me.id && searchKey(name).includes(key)
  const bots = useMemo(() => allAgents.filter((agent) => agent.enabled), [allAgents])
  const shownBots = bots.filter(matches)
  const shownPeople = people?.filter(matches) ?? []

  if (error) return <p className="text-danger">{describeError(t, error)}</p>
  if (!people) return <Spinner />
  return (
    <div className="flex flex-col gap-4">
      {people.length + bots.length > SEARCH_FROM && (
        <TextField type="search" label={t('channel.find')} value={search} onChange={setSearch} />
      )}
      {shownBots.length > 0 && (
        <Group title={t('channel.bots')}>
          {shownBots.map((agent) => (
            <Checkbox
              key={agent.id}
              checked={value.agents.includes(agent.id)}
              onChange={() => onChange({ ...value, agents: toggle(value.agents, agent.id) })}
              label={
                <>
                  <BotFace
                    color={agent.color}
                    shape={agent.shape}
                    avatar={agent.avatar}
                    size={32}
                  />
                  <span className="truncate">{agent.name}</span>
                </>
              }
            />
          ))}
        </Group>
      )}
      {shownPeople.length > 0 && (
        <Group title={t('channel.people')}>
          {shownPeople.map((person) => (
            <Checkbox
              key={person.id}
              checked={value.users.includes(person.id)}
              onChange={() => onChange({ ...value, users: toggle(value.users, person.id) })}
              label={
                <>
                  <PersonFace id={person.id} name={person.name} size={32} />
                  <span className="truncate">{person.name}</span>
                </>
              }
            />
          ))}
        </Group>
      )}
      {shownBots.length + shownPeople.length === 0 && (
        <p className="text-muted">{t('channel.nobodyLeft')}</p>
      )}
    </div>
  )
}
