import {
  columnType,
  editText,
  linksOf,
  NOT_READABLE,
  readTyped,
  TYPE_ICONS,
  typingText,
} from '@simple/chat-core'
import type { CellValue, Field } from '@simple/contracts'
import { isFileType, isFixed } from '@simple/contracts/table-values'
import * as Linking from 'expo-linking'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { toast } from '../../ui/toast'
import { CellView, CheckMark } from './cell-view'
import { DateBox } from './date-box'
import { FileField } from './file-field'
import { LinkPick, ValuePick } from './pick-sheet'
import { PlaceField } from './place-field'
import { SensitivityMark } from './sensitivity-mark'
import { TypeBox } from './type-box'

const useStyles = makeStyles((look) => ({
  field: { gap: 6 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  box: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: look.fieldLine,
    backgroundColor: look.field,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  still: { minHeight: 32, justifyContent: 'center', alignItems: 'flex-start' },
  grow: { flex: 1 },
  inside: { flex: 1, alignItems: 'flex-start' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 4 },
}))

interface InputProps {
  field: Field
  value: CellValue | undefined
  overdue?: boolean
  editable: boolean
  onChange: (value: CellValue) => void
  /** Dòng chưa lưu: ghi nhận theo từng chữ, vì bấm Lưu không làm ô mất tiêu điểm. */
  live?: boolean
  onBad?: (bad: boolean) => void
}

function TextField({ field, value, onChange, live, onBad }: InputProps) {
  const { t, locale } = useLocale()
  const act = useAct()
  const before = editText(field, value, locale)
  const typing = typingText(field, value, locale)
  const [bad, setBad] = useState(false)
  const typed = useRef<string>(undefined)
  const read = (text: string) =>
    text === before || text === typing ? undefined : readTyped(field, text)
  const mark = (next: boolean) => {
    if (next !== bad) onBad?.(next)
    setBad(next)
  }
  const save = () => {
    const text = typed.current
    if (live || text === undefined) return
    const next = read(text)
    if (next === undefined) return
    if (next !== NOT_READABLE) {
      typed.current = undefined
      return onChange(next)
    }
    mark(true)
    toast(t('data.notRead', { name: field.name }))
  }
  // Rời trang khi đang gõ dở thì điện thoại không báo ô mất tiêu điểm, nên lưu nốt ở đây.
  const latest = useRef(save)
  useEffect(() => {
    latest.current = save
  })
  useEffect(() => () => latest.current(), [])
  const box = (
    <TypeBox
      // Người khác vừa đổi ô này thì hiện giá trị mới. Đang gõ dòng chưa lưu thì giữ nguyên ô.
      key={live ? 'live' : before}
      field={field}
      label={field.name}
      start={before}
      typing={typing}
      bad={bad}
      onDone={save}
      onText={(text) => {
        typed.current = text
        if (!live) return mark(false)
        const next = readTyped(field, text)
        mark(next === NOT_READABLE)
        if (next !== NOT_READABLE) onChange(next)
      }}
    />
  )
  if (field.type !== 'phone' || !before || live) return box
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1 }}>{box}</View>
      <IconButton
        icon="phone"
        label={t('data.call', { name: before })}
        onPress={() => void act(() => Linking.openURL(`tel:${before.replace(/[^\d+]/g, '')}`))}
      />
    </View>
  )
}

/** Ô bấm vào thì mở danh sách để chọn. */
function PickField({ field, value, onChange }: InputProps) {
  const styles = useStyles()
  const { muted } = useLook()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <>
      <Press accessibilityLabel={field.name} onPress={() => setOpen(true)} style={styles.box}>
        <View style={styles.inside}>
          <CellView field={field} value={value} />
        </View>
        <Icon name="chevronDown" size={16} color={muted} />
      </Press>
      {open &&
        (field.type === 'link' ? (
          <LinkPick
            field={field}
            linked={linksOf(value)}
            single={field.single}
            onChange={(next) => onChange(next.length > 0 ? next : null)}
            onClose={close}
          />
        ) : (
          <ValuePick
            field={field}
            selected={value ? [String(value)] : []}
            onPick={(id) => {
              onChange(id === value ? null : id)
              close()
            }}
            onClose={close}
          />
        ))}
    </>
  )
}

function DateField({ field, value, overdue, onChange }: InputProps) {
  const styles = useStyles()
  const { muted } = useLook()
  return (
    <DateBox
      label={field.name}
      value={typeof value === 'string' ? value : undefined}
      onChange={onChange}
    >
      {(open) => (
        <Press accessibilityLabel={field.name} onPress={open} style={styles.box}>
          <View style={styles.inside}>
            <CellView field={field} value={value} overdue={overdue ?? false} />
          </View>
          <Icon name="calendar" size={18} color={muted} />
        </Press>
      )}
    </DateBox>
  )
}

function Input(given: InputProps) {
  const styles = useStyles()
  const props = { ...given, editable: given.editable && !isFixed(given.field) }
  const { field, value, editable, overdue, onChange } = props
  if (isFileType(field.type)) return <FileField {...props} />
  if (!editable) {
    return (
      <View style={styles.still}>
        {value === undefined || value === null ? (
          <Txt tone="muted">–</Txt>
        ) : (
          <CellView field={field} value={value} overdue={overdue ?? false} />
        )}
      </View>
    )
  }
  if (field.type === 'date') return <DateField {...props} />
  if (field.type === 'check') {
    return (
      <Press
        accessibilityRole="checkbox"
        accessibilityLabel={field.name}
        accessibilityState={{ checked: value === true }}
        onPress={() => onChange(value !== true)}
        style={styles.box}
      >
        <CheckMark on={value === true} />
      </Press>
    )
  }
  if (field.type === 'select' || field.type === 'person' || field.type === 'link') {
    return <PickField {...props} />
  }
  if (field.type === 'location') {
    return <PlaceField field={field} value={value} onChange={onChange} onBad={props.onBad} />
  }
  return <TextField {...props} />
}

/** Một cột trong trang chi tiết: tên cột ở trên, ô sửa ở dưới. */
export function FieldInput(props: InputProps) {
  const styles = useStyles()
  const { muted } = useLook()
  const { field } = props
  return (
    <View style={styles.field}>
      <View style={styles.label}>
        <Icon name={TYPE_ICONS[columnType(field)]} size={15} color={muted} />
        <Txt size={14} tone="muted" numberOfLines={1} style={styles.grow}>
          {field.name}
        </Txt>
        <SensitivityMark explains item={field} />
      </View>
      <Input {...props} />
    </View>
  )
}
