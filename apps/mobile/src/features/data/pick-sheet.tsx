import { dataApi, toggleLink } from '@simple/chat-core'
import type { Field, LinkedRecord } from '@simple/contracts'
import { VIEWER } from '@simple/contracts/table-values'
import { searchKey } from '@simple/i18n'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useChat } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { useLook } from '../../state/theme'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { SearchBox } from '../../ui/search-box'
import { Sheet } from '../../ui/sheet'
import { Txt } from '../../ui/text'
import { ChoiceChip, PersonChip } from './chips'

export interface PickItem {
  id: string
  /** Chữ để tìm. */
  label: string
  view?: ReactNode
}

/** Vẽ nhiều nhất chừng này mục. Còn nữa thì gõ để tìm. */
const MAX_SHOWN = 60
/** Ít mục thì nhìn là thấy, không cần ô tìm. */
const SEARCH_FROM = 8

const ROW = {
  minHeight: 50,
  paddingHorizontal: 22,
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
} as const

/** Tấm trượt để chọn từ danh sách, có ô tìm khi danh sách dài. */
export function PickSheet(props: {
  title: string
  items: readonly PickItem[] | undefined
  selected: readonly string[]
  onPick: (id: string) => void
  onClose: () => void
  /** Có thì nơi gọi tự tìm, danh sách chỉ hiện kết quả. */
  onSearch?: ((text: string) => void) | undefined
  /** Lời hiện khi không có gì để chọn. */
  none?: string
}) {
  const { t } = useLocale()
  const { accent } = useLook()
  const [text, setText] = useState('')
  const { title, items, selected, onPick, onClose, onSearch } = props
  const wanted = searchKey(text.trim())
  const found = onSearch
    ? items
    : items?.filter(({ label }) => !wanted || searchKey(label).includes(wanted))
  return (
    <Sheet title={title} onClose={onClose}>
      {(onSearch || (items && items.length > SEARCH_FROM)) && (
        <SearchBox
          label={t('data.pickSearch')}
          value={text}
          onChange={(next) => {
            setText(next)
            onSearch?.(next.trim())
          }}
        />
      )}
      {!found && <ActivityIndicator color={accent} style={{ padding: 24 }} />}
      {found?.length === 0 && (
        <Txt tone="muted" style={{ textAlign: 'center', padding: 24 }}>
          {(items?.length === 0 && props.none) || t('data.pickNone')}
        </Txt>
      )}
      {found?.slice(0, MAX_SHOWN).map(({ id, label, view }) => {
        const checked = selected.includes(id)
        return (
          <Press
            key={id}
            accessibilityLabel={label}
            accessibilityState={{ selected: checked }}
            onPress={() => onPick(id)}
            style={ROW}
          >
            <View style={{ flex: 1, alignItems: 'flex-start' }}>
              {view ?? <Txt numberOfLines={2}>{label}</Txt>}
            </View>
            {checked && <Icon name="check" size={18} color={accent} />}
          </Press>
        )
      })}
    </Sheet>
  )
}

/** Người trong công ty và các bot. */
function usePeopleItems(): PickItem[] {
  const people = useChat((state) => state.people)
  const agents = useChat((state) => state.agents)
  const me = useMe()
  const all = [...Object.values({ ...people, [me.id]: { id: me.id, name: me.name } }), ...agents]
  return all.map(({ id, name }) => ({ id, label: name, view: <PersonChip id={id} size={16} /> }))
}

/** Tìm dòng ở bảng kia. Bảng lớn nên máy chủ tìm, mỗi lần chỉ lấy vài chục dòng. */
function useLinkSearch(tableId: string | null) {
  const [items, setItems] = useState<LinkedRecord[]>()
  const [text, setText] = useState('')
  useEffect(() => {
    if (!tableId) return
    let current = true
    const find = async () => {
      const { fields } = await dataApi.table(tableId)
      const primary = fields[0]?.id ?? ''
      const { items: rows } = await dataApi.query({
        tableId,
        search: text || undefined,
        limit: 30,
        fields: [primary],
        format: 'ids',
      })
      return rows.map(({ id, fields: cells }) => ({ id, title: String(cells[primary] ?? '') }))
    }
    const timer = setTimeout(
      () =>
        find().then(
          (rows) => current && setItems(rows),
          () => current && setItems([]),
        ),
      text ? 220 : 0,
    )
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [tableId, text])
  return { items, searching: text !== '', search: setText }
}

interface FieldPickProps {
  field: Field
  /** Bộ lọc thì chọn được cả "chính người đang xem". */
  viewed?: boolean
  selected: readonly string[]
  onPick: (id: string) => void
  onClose: () => void
}

/** Chọn giá trị cho cột Chọn một và cột Người. */
export function ValuePick({ field, viewed = false, ...rest }: FieldPickProps) {
  const { t } = useLocale()
  const everyone = usePeopleItems()
  const people = viewed ? [{ id: VIEWER, label: t('data.viewer') }, ...everyone] : everyone
  const choices = useMemo(
    () =>
      field.choices.map((choice) => ({
        id: choice.id,
        label: choice.name,
        view: <ChoiceChip choice={choice} />,
      })),
    [field.choices],
  )
  return (
    <PickSheet title={field.name} items={field.type === 'person' ? people : choices} {...rest} />
  )
}

/** Chọn dòng ở bảng được liên kết. */
export function LinkPick(props: {
  field: Field
  linked: readonly LinkedRecord[]
  /** Bộ lọc thì luôn chọn được nhiều. */
  single?: boolean
  onChange: (linked: LinkedRecord[]) => void
  onClose: () => void
}) {
  const { t } = useLocale()
  const { field, linked, single = false, onChange, onClose } = props
  const { items, searching, search } = useLinkSearch(field.linkTableId)
  const ids = linked.map(({ id }) => id)
  // Đã chọn thì nằm trên cùng, để bỏ chọn được mà không phải tìm lại.
  const shown =
    items && (searching ? items : [...linked, ...items.filter(({ id }) => !ids.includes(id))])
  return (
    <PickSheet
      title={field.name}
      items={shown?.map(({ id, title }) => ({ id, label: title || t('data.unnamed') }))}
      selected={ids}
      onSearch={search}
      onClose={onClose}
      onPick={(id) => {
        const row = shown?.find((item) => item.id === id)
        if (!row) return
        onChange(toggleLink({ single }, linked, row))
        if (single) onClose()
      }}
    />
  )
}
