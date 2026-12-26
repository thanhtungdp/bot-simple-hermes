import { cellText, linksOf, NOT_READABLE, readTyped, typingText } from '@simple/chat-core'
import type { Condition, Field, LinkedRecord } from '@simple/contracts'
import { formatDate, VIEWER } from '@simple/contracts/table-values'
import { useEffect, useState } from 'react'
import { useLocale } from '../../state/locale'
import { Button } from '../../ui/button'
import { Picker } from '../../ui/picker'
import { DateBox } from './date-box'
import { LinkPick, ValuePick } from './pick-sheet'
import { TypeBox } from './type-box'
import { useNameOf } from './use-data'

interface ValueProps {
  field: Field
  value: Condition['value']
  onChange: (value: Condition['value']) => void
}

const listOf = (value: Condition['value']) =>
  (Array.isArray(value) ? value : value === undefined ? [] : [value]).map(String)

/** Chọn một hoặc nhiều mục: lựa chọn, người hoặc dòng ở bảng khác. */
function ManyValues({ field, value, onChange }: ValueProps) {
  const { t, locale } = useLocale()
  const nameOf = useNameOf()
  const [open, setOpen] = useState(false)
  const [linked, setLinked] = useState<LinkedRecord[]>([])
  const ids = listOf(value)
  const rows = ids.map((id) => linked.find((item) => item.id === id) ?? { id, title: '…' })
  const names = field.type === 'link' ? linksOf(rows).map(({ title }) => title ?? '…') : []
  const labels =
    field.type === 'link'
      ? names
      : ids.map((id) => (id === VIEWER ? t('data.viewer') : cellText(field, id, nameOf, locale)))
  const close = () => setOpen(false)
  return (
    <>
      <Button small variant="secondary" icon="chevronDown" onPress={() => setOpen(true)}>
        {labels.length > 0 ? labels.join(', ') : t('data.pickValue')}
      </Button>
      {open &&
        (field.type === 'link' ? (
          <LinkPick
            field={field}
            linked={rows}
            onChange={(next) => {
              setLinked(next)
              onChange(next.map(({ id }) => id))
            }}
            onClose={close}
          />
        ) : (
          <ValuePick
            field={field}
            viewed
            selected={ids}
            onPick={(id) =>
              onChange(ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id])
            }
            onClose={close}
          />
        ))}
    </>
  )
}

function TypedValue({ field, value, onChange }: ValueProps) {
  const { t, locale } = useLocale()
  const [text, setText] = useState(() => typingText(field, value as string, locale))
  const read = readTyped(field, text)
  // Gõ xong một nhịp mới lọc, để không hỏi máy chủ theo từng phím.
  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ chạy khi chữ đổi
  useEffect(() => {
    if (read === NOT_READABLE) return
    const next = (read ?? undefined) as Condition['value']
    if (next === value) return
    const timer = setTimeout(() => onChange(next), 350)
    return () => clearTimeout(timer)
  }, [text])
  return (
    <TypeBox
      field={field}
      label={t('data.value')}
      start={text}
      bad={read === NOT_READABLE}
      onText={setText}
    />
  )
}

/** Ô nhập giá trị của một điều kiện lọc, theo loại cột. */
export function FilterValue(props: ValueProps) {
  const { t } = useLocale()
  const { field, value, onChange } = props
  if (field.type === 'check') {
    return (
      <Picker
        label={t('data.value')}
        value={value === false ? 'false' : 'true'}
        options={[
          { value: 'true', label: t('data.checked') },
          { value: 'false', label: t('data.unchecked') },
        ]}
        onChange={(next) => onChange(next === 'true')}
      />
    )
  }
  if (field.type === 'date') {
    const day = typeof value === 'string' ? value : undefined
    return (
      <DateBox label={field.name} value={day} onChange={(next) => onChange(next ?? undefined)}>
        {(open) => (
          <Button small variant="secondary" icon="calendar" onPress={open}>
            {day ? formatDate(day) : t('data.pickValue')}
          </Button>
        )}
      </DateBox>
    )
  }
  if (['select', 'person', 'link'].includes(field.type)) return <ManyValues {...props} />
  return <TypedValue {...props} />
}
