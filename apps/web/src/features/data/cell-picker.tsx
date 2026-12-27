import { describeError, linksOf, pickable, toggleAll, toggleLink } from '@simple/chat-core'
import type { CellValue, Field, LinkedRecord } from '@simple/contracts'
import { isFileType, MAX_LINKS } from '@simple/contracts/table-values'
import { toast } from '@simple/ui-web'
import { useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { ChoiceChip } from './choice-chip'
import { FileEditor } from './files/file-editor'
import { PersonChip } from './person-chip'
import { PickList } from './pick-list'
import { PlacePicker } from './place-picker'
import { useLinkSearch } from './use-link-search'

interface PickerProps {
  field: Field
  value: CellValue | undefined
  onChange: (value: CellValue) => void
  onDone: () => void
}

/** Người trong công ty, kèm các bot nếu cần. */
export function usePeopleItems(withBots = true) {
  const people = useChat((state) => state.people)
  const agents = useChat((state) => state.agents)
  const me = useMe()
  const all = [
    ...Object.values({ ...people, [me.id]: { id: me.id, name: me.name } }),
    ...(withBots ? agents : []),
  ]
  return all.map(({ id, name }) => ({ id, label: name, view: <PersonChip id={id} /> }))
}

function PersonPicker({ field, value, onChange, onDone }: PickerProps) {
  const items = usePeopleItems()
  return (
    <PickList
      label={field.name}
      items={items}
      selected={value ? [String(value)] : []}
      onPick={(id) => {
        onChange(id === value ? null : id)
        onDone()
      }}
    />
  )
}

function LinkPicker({ field, value, onChange, onDone }: PickerProps) {
  const { t } = useLocale()
  const { links, items, more, searching } = useLinkSearch(field.linkTableId)
  const [first] = useState(() => linksOf(value))
  const [linked, setLinked] = useState(first)
  const shown = pickable({ items, searching }, first, linked)
  const save = (next: LinkedRecord[]) => {
    if (next.length > MAX_LINKS) return toast(t('data.tooManyLinks', { count: MAX_LINKS }))
    setLinked(next)
    onChange(next.length > 0 ? next : null)
    if (field.single) onDone()
  }
  const ids = new Set(linked.map(({ id }) => id))
  const isAll = !more && Boolean(items?.length) && items?.every(({ id }) => ids.has(id))
  const pickAll = async () => {
    try {
      save(toggleAll(linked, await links.all()))
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  return (
    <PickList
      label={field.name}
      items={shown?.map(({ id, title }) => ({ id, label: title ?? t('data.hiddenRow') }))}
      selected={[...ids]}
      onPick={(id) => {
        const row = shown?.find((item) => item.id === id)
        if (row) save(toggleLink(field, linked, row))
      }}
      onSearch={links.search}
      onEnd={links.more}
      bar={
        !field.single &&
        Boolean(items?.length) && (
          <div className="flex h-9 items-center justify-between px-2.5 text-[14px]">
            <span className="text-muted tabular-nums">{t('data.picked', { count: ids.size })}</span>
            <button
              type="button"
              onClick={() => void pickAll()}
              className="h-9 font-semibold text-accent"
            >
              {t(isAll ? 'data.unpickAll' : 'data.pickAll')}
            </button>
          </div>
        )
      }
    />
  )
}

/** Bảng chọn cho cột Chọn một, Người, Liên kết, Vị trí và các cột file. */
export function CellPicker(props: PickerProps) {
  const { field, value, onChange, onDone } = props
  if (field.type === 'person') return <PersonPicker {...props} />
  if (field.type === 'link') return <LinkPicker {...props} />
  if (field.type === 'location') {
    return <PlacePicker field={field} value={value} onChange={onChange} />
  }
  if (isFileType(field.type)) {
    return (
      <div className="max-h-90 w-72 max-w-full overflow-y-auto p-3">
        <FileEditor field={field} value={value} editable onChange={onChange} />
      </div>
    )
  }
  return (
    <PickList
      label={field.name}
      items={field.choices.map((choice) => ({
        id: choice.id,
        label: choice.name,
        view: <ChoiceChip choice={choice} />,
      }))}
      selected={value ? [String(value)] : []}
      onPick={(id) => {
        onChange(id === value ? null : id)
        onDone()
      }}
    />
  )
}

export const isPicked = ({ type }: Pick<Field, 'type'>) =>
  ['select', 'person', 'link', 'location'].includes(type) || isFileType(type)
