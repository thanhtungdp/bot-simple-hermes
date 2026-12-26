import { type Contact, contactsOf, toggledContact } from '@simple/chat-core'
import { searchKey } from '@simple/i18n'
import { BotFace, cx, Icon } from '@simple/ui-web'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { PersonFace } from '../people/person-face'

const NONE: ReadonlySet<string> = new Set()

function Face({ item, size }: { item: Contact; size: number }) {
  if (item.kind === 'person') return <PersonFace id={item.id} name={item.name} size={size} />
  const { color, shape, avatar } = item.who
  return <BotFace color={color} shape={shape} avatar={avatar} size={size} />
}

function ContactRow(props: { item: Contact; on: boolean; onToggle: () => void }) {
  const { item, on } = props
  const detail = item.kind === 'agent' ? item.who.role : item.who.title
  return (
    <li className="[contain-intrinsic-size:auto_56px] [content-visibility:auto]">
      <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl px-2 hover:bg-hover has-focus-visible:outline-2 has-focus-visible:outline-accent">
        <input type="checkbox" className="sr-only" checked={on} onChange={props.onToggle} />
        <Face item={item} size={38} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{item.name}</span>
          {detail && <span className="block truncate text-muted text-sm">{detail}</span>}
        </span>
        <span
          className={cx(
            'grid size-6 shrink-0 place-items-center rounded-full border-2',
            on ? 'border-accent bg-accent text-on-accent' : 'border-line',
          )}
        >
          {on && <Icon name="check" size={14} />}
        </span>
      </label>
    </li>
  )
}

/** Những người vừa chọn, bấm vào để bỏ. Chọn thêm thì hàng tự cuộn tới người mới. */
function PickedStrip(props: { picked: readonly Contact[]; onRemove: (item: Contact) => void }) {
  const { t } = useLocale()
  const { picked } = props
  const strip = useRef<HTMLUListElement>(null)
  const count = useRef(0)
  useEffect(() => {
    if (picked.length > count.current) strip.current?.scrollTo({ left: 1e6, behavior: 'smooth' })
    count.current = picked.length
  }, [picked.length])
  if (picked.length === 0) return null
  return (
    <ul
      ref={strip}
      aria-label={t('channel.picked', { count: picked.length })}
      className="flex shrink-0 gap-1 overflow-x-auto py-1"
    >
      {picked.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            aria-label={t('channel.unpick', { name: item.name })}
            onClick={() => props.onRemove(item)}
            className="flex w-16 flex-col items-center gap-1 rounded-2xl p-1 hover:bg-hover"
          >
            <span className="relative">
              <Face item={item} size={42} />
              <span className="absolute -right-1 -bottom-0.5 grid size-5 place-items-center rounded-full border-2 border-surface bg-muted text-surface">
                <Icon name="close" size={10} />
              </span>
            </span>
            <span className="w-full truncate text-center text-xs">{item.name}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/**
 * Chọn người và bot để đưa vào kênh, cùng cách làm với app điện thoại: ô tìm và nút lọc đứng yên,
 * danh sách cuộn, người đã chọn nằm dưới. `present` là những ai đã ở trong đó.
 */
export function PeoplePicker(props: {
  picked: readonly Contact[]
  onChange: (picked: readonly Contact[]) => void
  present?: ReadonlySet<string>
}) {
  const { t } = useLocale()
  const { picked, onChange, present = NONE } = props
  const me = useMe()
  const agents = useChat((state) => state.agents)
  const people = useChat((state) => state.people)
  const [search, setSearch] = useState('')
  const [only, setOnly] = useState<Contact['kind']>()
  const { bots, persons } = useMemo(
    () => contactsOf(agents, people, new Set([me.id, ...present])),
    [agents, people, me.id, present],
  )
  const chosen = new Set(picked.map(({ id }) => id))
  const key = searchKey(search.trim())
  const groups = [
    { kind: 'agent', label: t('channel.bots'), list: bots },
    { kind: 'person', label: t('channel.people'), list: persons },
  ] as const
  const shown = groups
    .map((group) => ({ ...group, list: group.list.filter((item) => item.key.includes(key)) }))
    .filter(({ kind, list }) => list.length > 0 && (!only || only === kind))
  const toggle = (item: Contact) => onChange(toggledContact(item)(picked))
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <label className="flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-secondary px-4 text-muted focus-within:outline-2 focus-within:outline-accent">
        <Icon name="search" size={18} />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t('channel.find')}
          aria-label={t('channel.find')}
          className="min-w-0 flex-1 bg-transparent text-ink outline-none"
        />
      </label>
      {bots.length > 0 && persons.length > 0 && (
        <div className="flex shrink-0 gap-2">
          {[{ kind: undefined, label: t('channel.everyone') }, ...groups].map(({ kind, label }) => (
            <button
              key={label}
              type="button"
              aria-pressed={only === kind}
              onClick={() => setOnly(kind)}
              className={cx(
                'min-h-9 rounded-full px-3.5 font-semibold text-sm',
                only === kind ? 'bg-accent text-on-accent' : 'bg-secondary hover:bg-hover',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="-mx-2 min-h-0 flex-1 overflow-y-auto">
        {shown.map(({ kind, label, list }) => (
          <section key={kind} aria-label={label}>
            <h3 className="px-2 pt-2 pb-1 font-bold text-[13px] text-muted">
              {label} ({list.length})
            </h3>
            <ul>
              {list.map((item) => (
                <ContactRow
                  key={item.id}
                  item={item}
                  on={chosen.has(item.id)}
                  onToggle={() => toggle(item)}
                />
              ))}
            </ul>
          </section>
        ))}
        {shown.length === 0 && (
          <p className="px-2 py-6 text-center text-muted">
            {t(search ? 'chat.noResult' : 'channel.nobodyLeft')}
          </p>
        )}
      </div>
      <PickedStrip picked={picked} onRemove={toggle} />
    </div>
  )
}
