import { dataApi, linksOf, toggleLink } from '@simple/chat-core'
import type { CellValue, Field, LinkedRecord } from '@simple/contracts'
import { isFileType } from '@simple/contracts/table-values'
import { useEffect, useRef, useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { ChoiceChip } from './choice-chip'
import { FileEditor } from './files/file-editor'
import { PersonChip } from './person-chip'
import { PickList } from './pick-list'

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

/** Tìm dòng ở bảng kia. Bảng lớn nên máy chủ tìm, mỗi lần chỉ lấy vài chục dòng. */
export function useLinkSearch(tableId: string | null) {
  const [items, setItems] = useState<LinkedRecord[]>()
  const [text, setText] = useState('')
  const last = useRef(0)
  useEffect(() => {
    if (!tableId) return setItems([])
    last.current += 1
    const turn = last.current
    const find = async () => {
      try {
        const { fields } = await dataApi.table(tableId)
        const primary = fields[0]?.id ?? ''
        const { items: rows } = await dataApi.query({
          tableId,
          search: text || undefined,
          limit: 30,
          fields: [primary],
          format: 'ids',
        })
        if (turn !== last.current) return
        setItems(rows.map(({ id, fields: cells }) => ({ id, title: String(cells[primary] ?? '') })))
      } catch {
        if (turn === last.current) setItems([])
      }
    }
    const timer = setTimeout(find, text ? 180 : 0)
    return () => clearTimeout(timer)
  }, [tableId, text])
  return { items, searching: text !== '', search: setText }
}

function LinkPicker({ field, value, onChange, onDone }: PickerProps) {
  const { t } = useLocale()
  const { items, searching, search } = useLinkSearch(field.linkTableId)
  const [linked, setLinked] = useState(linksOf(value))
  const ids = linked.map(({ id }) => id)
  // Đã chọn thì nằm trên cùng, để bỏ chọn được mà không phải tìm lại.
  // Đang tìm thì chỉ hiện kết quả, để Enter không bỏ nhầm dòng đã chọn.
  const shown =
    items && (searching ? items : [...linked, ...items.filter(({ id }) => !ids.includes(id))])
  const pick = (id: string) => {
    const row = shown?.find((item) => item.id === id)
    if (!row) return
    const next = toggleLink(field, linked, row)
    setLinked(next)
    onChange(next.length > 0 ? next : null)
    if (field.single) onDone()
  }
  return (
    <PickList
      label={field.name}
      items={shown?.map(({ id, title }) => ({ id, label: title ?? t('data.hiddenRow') }))}
      selected={ids}
      onPick={pick}
      onSearch={search}
    />
  )
}

/** Bảng chọn cho cột Chọn một, Người, Liên kết và các cột file. */
export function CellPicker(props: PickerProps) {
  const { field, value, onChange, onDone } = props
  if (field.type === 'person') return <PersonPicker {...props} />
  if (field.type === 'link') return <LinkPicker {...props} />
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
  type === 'select' || type === 'person' || type === 'link' || isFileType(type)
