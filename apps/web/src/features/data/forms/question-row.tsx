import { TYPE_ICONS } from '@simple/chat-core'
import type { Field, FormQuestion } from '@simple/contracts'
import { Icon, IconButton, Switch, TextField } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'

/** Một câu hỏi. Bấm vào thì mở phần sửa ngay tại chỗ. */
export function QuestionRow(props: {
  field: Field
  question: FormQuestion
  opened: boolean
  onOpen: () => void
  onChange: (part: Partial<FormQuestion>) => void
  /** Không có thì câu này đang ở đầu hoặc cuối. */
  onUp: (() => void) | undefined
  onDown: (() => void) | undefined
  onDrop: () => void
}) {
  const { t } = useLocale()
  const { field, question, opened, onOpen, onChange, onUp, onDown, onDrop } = props
  return (
    <li className="rounded-2xl border-[1.5px] border-line">
      <button
        type="button"
        aria-expanded={opened}
        onClick={onOpen}
        className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3.5 py-2 text-left hover:bg-hover"
      >
        <span className="text-muted">
          <Icon name={TYPE_ICONS[field.type]} size={18} />
        </span>
        <span className="min-w-0 flex-1 truncate">
          {question.label || field.name}
          {question.required && (
            <span className="text-danger">
              {' *'}
              <span className="sr-only">{t('form.required')}</span>
            </span>
          )}
        </span>
        <span className="text-muted">
          <Icon name={opened ? 'chevronUp' : 'chevronDown'} size={18} />
        </span>
      </button>
      {opened && (
        <div className="flex flex-col gap-4 px-3.5 pt-2 pb-3">
          <TextField
            label={t('form.label')}
            value={question.label}
            placeholder={field.name}
            onChange={(label) => onChange({ label })}
            maxLength={200}
          />
          <TextField
            label={t('form.help')}
            value={question.help}
            onChange={(help) => onChange({ help })}
            maxLength={300}
          />
          <Switch
            label={t('form.required')}
            checked={question.required}
            onChange={(required) => onChange({ required })}
          />
          <div className="-mx-1.5 flex items-center text-muted">
            <IconButton icon="chevronUp" label={t('form.up')} disabled={!onUp} onClick={onUp} />
            <IconButton
              icon="chevronDown"
              label={t('form.down')}
              disabled={!onDown}
              onClick={onDown}
            />
            <IconButton
              icon="trash"
              label={t('form.drop')}
              onClick={onDrop}
              className="ml-auto text-danger"
            />
          </div>
        </div>
      )}
    </li>
  )
}
