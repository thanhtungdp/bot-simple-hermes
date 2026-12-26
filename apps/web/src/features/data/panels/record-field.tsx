import {
  columnType,
  editText,
  NOT_READABLE,
  readTyped,
  TYPE_ICONS,
  typingText,
} from '@simple/chat-core'
import type { CellValue, Field } from '@simple/contracts'
import { isFileType, isFixed } from '@simple/contracts/table-values'
import { cx, Icon, Popup, toast } from '@simple/ui-web'
import { useRef, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { CellPicker, isPicked } from '../cell-picker'
import { CellView } from '../cell-view'
import { FileEditor } from '../files/file-editor'
import { SensitivityMark } from '../sensitivity'

const BOX = 'min-h-11 w-full rounded-xl border-[1.5px] border-line bg-surface px-3 text-left'

function TextInput({ field, value, onChange }: InputProps) {
  const { t, locale } = useLocale()
  const before = editText(field, value, locale)
  const typing = typingText(field, value, locale)
  const [text, setText] = useState(before)
  const [shown, setShown] = useState(before)
  // Người khác vừa đổi ô này thì hiện giá trị mới.
  if (shown !== before) {
    setShown(before)
    setText(before)
  }
  const save = () => {
    if (text === before || text === typing) return setText(before)
    const next = readTyped(field, text)
    if (next !== NOT_READABLE) return onChange(next)
    toast(t('data.notRead', { name: field.name }))
    setText(before)
  }
  return (
    <textarea
      rows={1}
      aria-label={field.name}
      placeholder={field.type === 'date' ? t('data.dateFormat') : undefined}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onFocus={() => text === before && setText(typing)}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return
        if (event.key === 'Enter' && (field.type !== 'text' || !event.shiftKey)) {
          event.preventDefault()
          event.currentTarget.blur()
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          setText(typing)
        }
      }}
      className={cx(BOX, 'block field-sizing-content max-h-60 resize-none py-2 outline-accent')}
    />
  )
}

interface InputProps {
  field: Field
  value: CellValue | undefined
  overdue: boolean
  editable: boolean
  onChange: (value: CellValue) => void
}

/** Một ô trong bảng thông tin dòng: nhãn bên trái, ô sửa bên phải. */
export function RecordField(props: InputProps) {
  const { field, value, overdue, onChange } = props
  const editable = props.editable && !isFixed(field)
  const box = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const view = <CellView field={field} value={value} overdue={overdue} />
  const input = () => {
    if (isFileType(field.type)) {
      return <FileEditor field={field} value={value} editable={editable} onChange={onChange} />
    }
    if (!editable) return <div className={cx(BOX, 'flex items-center bg-row py-2')}>{view}</div>
    if (!isPicked(field) && field.type !== 'check') return <TextInput {...props} />
    return (
      <>
        <button
          ref={box}
          type="button"
          aria-label={field.name}
          aria-pressed={field.type === 'check' ? value === true : undefined}
          onClick={() => (field.type === 'check' ? onChange(value !== true) : setOpen(true))}
          className={cx(BOX, 'flex items-center py-1.5')}
        >
          {view}
        </button>
        {open && (
          <Popup label={field.name} anchor={box.current} onClose={() => setOpen(false)}>
            <CellPicker
              field={field}
              value={value}
              onChange={onChange}
              onDone={() => {
                setOpen(false)
                box.current?.focus()
              }}
            />
          </Popup>
        )}
      </>
    )
  }
  return (
    <div className="grid grid-cols-[128px_minmax(0,1fr)] items-start gap-3">
      <span className="flex min-w-0 gap-2 pt-2.5 text-[14px] text-muted" title={field.name}>
        <span className="pt-0.5">
          <Icon name={TYPE_ICONS[columnType(field)]} size={16} />
        </span>
        <span className="truncate">{field.name}</span>
        <span className="pt-1">
          <SensitivityMark item={field} />
        </span>
      </span>
      <div className="min-w-0">{input()}</div>
    </div>
  )
}
