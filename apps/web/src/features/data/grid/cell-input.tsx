import { NOT_READABLE, readTyped } from '@simple/chat-core'
import type { CellValue, Field } from '@simple/contracts'
import { formatDate, formatNumber } from '@simple/contracts/table-values'
import { cx, toast } from '@simple/ui-web'
import { useLayoutEffect, useRef, useState } from 'react'
import { useLocale } from '../../../app/locale'

/** Chữ để sửa: số có dấu phân cách, ngày theo kiểu ngày/tháng/năm. */
export function editText(field: Field, value: CellValue | undefined, locale: 'vi' | 'en') {
  if (value === null || value === undefined) return ''
  if (field.type === 'number' || field.type === 'money') return formatNumber(Number(value), locale)
  return field.type === 'date' ? formatDate(String(value)) : String(value)
}

/** Ô nhập nằm đè lên ô của lưới. Enter xuống dòng dưới, Tab sang cột kế, Esc bỏ. */
export function CellInput(props: {
  field: Field
  value: CellValue | undefined
  /** Vừa gõ chữ để bắt đầu: chữ mới thay hẳn chữ cũ. */
  fresh: boolean
  onSave: (value: CellValue) => void
  onLeave: (key: 'Enter' | 'Tab' | 'Escape' | 'blur', shift: boolean) => void
}) {
  const { t, locale } = useLocale()
  const { field, fresh, onSave, onLeave } = props
  const [bad, setBad] = useState(false)
  const box = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  const before = editText(field, props.value, locale)

  // Phải kịp trước khi trình duyệt chèn chữ vừa gõ, nên bộ gõ tiếng Việt nhận đủ từ chữ đầu.
  useLayoutEffect(() => {
    box.current?.focus({ preventScroll: true })
    if (!fresh) box.current?.setSelectionRange(before.length, before.length)
  }, [])

  const save = () => {
    const text = box.current?.value ?? ''
    if (text === before) return true
    const value = readTyped(field, text)
    if (value === NOT_READABLE) return false
    onSave(value)
    return true
  }
  const leave = (key: 'Enter' | 'Tab' | 'Escape' | 'blur', shift = false) => {
    if (done.current) return
    if (key !== 'Escape' && !save()) {
      setBad(true)
      if (key !== 'blur') return
      toast(t('data.notRead', { name: field.name }))
    }
    done.current = true
    onLeave(key, shift)
  }
  return (
    <input
      ref={box}
      defaultValue={fresh ? '' : before}
      aria-label={field.name}
      aria-invalid={bad}
      inputMode={field.type === 'phone' ? 'tel' : undefined}
      placeholder={field.type === 'date' ? t('data.dateFormat') : undefined}
      onChange={() => setBad(false)}
      onBlur={() => leave('blur')}
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.nativeEvent.isComposing) return
        const { key } = event
        if (key !== 'Enter' && key !== 'Tab' && key !== 'Escape') return
        event.preventDefault()
        leave(key, event.shiftKey)
      }}
      className={cx(
        'absolute inset-0 z-20 bg-surface px-3 outline-2 -outline-offset-2',
        (field.type === 'number' || field.type === 'money') && 'text-right',
        bad ? 'outline-danger' : 'outline-accent',
      )}
    />
  )
}
