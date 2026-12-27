import { describeError, linkSearchOf, pickable, toggleAll, toggleLink } from '@simple/chat-core'
import type { Field, LinkedRecord } from '@simple/contracts'
import { MAX_LINKS, VIEWER } from '@simple/contracts/table-values'
import { searchKey } from '@simple/i18n'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useStore } from 'zustand'
import { useChat } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { useLook } from '../../state/theme'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { SearchBox } from '../../ui/search-box'
import { Sheet } from '../../ui/sheet'
import { Txt } from '../../ui/text'
import { toast } from '../../ui/toast'
import { ChoiceChip, PersonChip } from './chips'
import { useDataStore } from './use-data'

export interface PickItem {
  id: string
  /** Chữ để tìm. */
  label: string
  view?: ReactNode
}

/** Vẽ từng đợt chừng này mục, cuộn gần hết thì vẽ thêm. */
const STEP = 60
/** Ít mục thì nhìn là thấy, không cần ô tìm. */
const SEARCH_FROM = 8

const ROW = {
  minHeight: 50,
  paddingHorizontal: 22,
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
} as const
const BAR = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  paddingHorizontal: 22,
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
  /** Danh sách đang có sắp hết. */
  onEnd?: (() => void) | undefined
  /** Hàng nằm giữa ô tìm và danh sách. */
  bar?: ReactNode
  /** Lời hiện khi không có gì để chọn. */
  none?: string
}) {
  const { t } = useLocale()
  const { accent } = useLook()
  const [text, setText] = useState('')
  const [drawn, setDrawn] = useState(STEP)
  const { title, items, onPick, onClose, onSearch, onEnd } = props
  const selected = new Set(props.selected)
  const wanted = searchKey(text.trim())
  const found = onSearch
    ? items
    : items?.filter(({ label }) => !wanted || searchKey(label).includes(wanted))
  return (
    <Sheet
      title={title}
      onClose={onClose}
      onEnd={() => {
        const total = found?.length ?? 0
        if (drawn < total) setDrawn(drawn + STEP)
        if (drawn + STEP >= total) onEnd?.()
      }}
    >
      {(onSearch || (items && items.length > SEARCH_FROM)) && (
        <SearchBox
          label={t('data.pickSearch')}
          value={text}
          onChange={(next) => {
            setText(next)
            setDrawn(STEP)
            onSearch?.(next.trim())
          }}
        />
      )}
      {props.bar}
      {!found && <ActivityIndicator color={accent} style={{ padding: 24 }} />}
      {found?.length === 0 && (
        <Txt tone="muted" style={{ textAlign: 'center', padding: 24 }}>
          {(items?.length === 0 && props.none) || t('data.pickNone')}
        </Txt>
      )}
      {found?.slice(0, drawn).map(({ id, label, view }) => {
        const checked = selected.has(id)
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

/** Tìm dòng ở bảng kia. Bảng lớn nên máy chủ tìm, cuộn tới đâu lấy tới đó. */
function useLinkSearch(tableId: string | null) {
  const data = useDataStore()
  const links = useMemo(() => linkSearchOf(data, tableId ?? ''), [data, tableId])
  useEffect(() => {
    if (!tableId) return
    links.open()
    return () => links.close()
  }, [links, tableId])
  const state = useStore(links.store)
  return { links, ...state }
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
  const { links, items, more, searching } = useLinkSearch(field.linkTableId)
  const [first] = useState(linked)
  const shown = pickable({ items, searching }, first, linked)
  const ids = linked.map(({ id }) => id)
  const isAll = !more && Boolean(items?.length) && items?.every(({ id }) => ids.includes(id))
  const save = (next: LinkedRecord[]) => {
    if (next.length > MAX_LINKS) return toast(t('data.tooManyLinks', { count: MAX_LINKS }))
    onChange(next)
    if (single) onClose()
  }
  const pickAll = async () => {
    try {
      save(toggleAll(linked, await links.all()))
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  return (
    <PickSheet
      title={field.name}
      items={shown?.map(({ id, title }) => ({ id, label: title || t('data.unnamed') }))}
      selected={ids}
      onSearch={links.search}
      onEnd={links.more}
      onClose={onClose}
      onPick={(id) => {
        const row = shown?.find((item) => item.id === id)
        if (row) save(toggleLink({ single }, linked, row))
      }}
      bar={
        !single && items?.length ? (
          <View style={BAR}>
            <Txt size={14} tone="muted">
              {t('data.picked', { count: ids.length })}
            </Txt>
            <Press onPress={() => void pickAll()} style={{ paddingVertical: 10 }}>
              <Txt size={15} weight={600} tone="accent">
                {t(isAll ? 'data.unpickAll' : 'data.pickAll')}
              </Txt>
            </Press>
          </View>
        ) : undefined
      }
    />
  )
}
