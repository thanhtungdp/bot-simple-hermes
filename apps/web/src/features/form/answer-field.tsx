import type { PublicQuestion } from '@simple/contracts'
import { symbolOf } from '@simple/contracts/table-values'
import { Checkbox, Select, TextArea, TextField } from '@simple/ui-web'
import { useLocale } from '../../app/locale'

const KEYBOARDS = { number: 'decimal', money: 'decimal', phone: 'tel' } as const

/** Ô trả lời hợp với loại cột: bàn phím số, lịch chọn ngày, danh sách lựa chọn. */
export function AnswerField(props: {
  question: PublicQuestion
  value: string | boolean | undefined
  error: string | undefined
  onChange: (value: string | boolean) => void
}) {
  const { t } = useLocale()
  const { question, value, error, onChange } = props
  const { type, required, choices } = question
  const label = required ? `${question.label} *` : question.label
  const shared = {
    label,
    value: typeof value === 'string' ? value : '',
    onChange,
    ...(question.help && { hint: question.help }),
    ...(error && { error }),
  }
  if (type === 'check') {
    const note = error ?? question.help
    return (
      <div>
        <Checkbox label={label} checked={value === true} onChange={onChange} />
        {note && (
          <p className={error ? 'text-[13px] font-medium text-danger' : 'text-[13px] text-muted'}>
            {note}
          </p>
        )}
      </div>
    )
  }
  if (type === 'select') {
    const options = choices.map(({ id, name }) => ({ value: id, label: name }))
    return <Select {...shared} options={[{ value: '', label: t('form.choose') }, ...options]} />
  }
  if (type === 'text') return <TextArea short {...shared} maxLength={5000} />
  if (type === 'date') return <TextField {...shared} type="date" max="9999-12-31" />
  return (
    <TextField
      {...shared}
      inputMode={KEYBOARDS[type]}
      autoComplete={type === 'phone' ? 'tel' : 'off'}
      maxLength={100}
      {...(question.currency && { trailing: symbolOf(question.currency) })}
    />
  )
}
