import type { AutomationAction, Field } from '@simple/contracts'
import {
  Icon,
  IconButton,
  PopupButton,
  PopupItem,
  Select,
  TextArea,
  TextField,
} from '@simple/ui-web'
import { useRef } from 'react'
import { useLocale } from '../../../app/locale'
import { TYPE_ICONS } from '../panels/field-types'
import { ACTION_ICONS, actionLabel } from './draft'
import type { Places } from './use-places'

/** Ô viết nội dung, có nút chèn tên cột vào đúng chỗ con trỏ. */
function Template(props: {
  label: string
  value: string
  fields: readonly Field[]
  onChange: (text: string) => void
}) {
  const { t } = useLocale()
  const { label, value, fields, onChange } = props
  const box = useRef<HTMLTextAreaElement>(null)
  const insert = (name: string) => {
    const at = box.current?.selectionStart ?? value.length
    const end = box.current?.selectionEnd ?? at
    onChange(`${value.slice(0, at)}{${name}}${value.slice(end)}`)
    const caret = at + name.length + 2
    requestAnimationFrame(() => {
      box.current?.focus()
      box.current?.setSelectionRange(caret, caret)
    })
  }
  return (
    <div>
      <TextArea label={label} value={value} onChange={onChange} maxLength={2_000} boxRef={box} />
      <PopupButton
        label={t('automation.insert')}
        className="max-h-80 w-64 overflow-y-auto"
        trigger={
          <button
            type="button"
            className="mt-1 flex h-10 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-accent hover:bg-hover"
          >
            <Icon name="plus" size={16} />
            {t('automation.insert')}
          </button>
        }
      >
        {(close) =>
          fields.map(({ id, name, type }) => (
            <PopupItem
              key={id}
              leading={<Icon name={TYPE_ICONS[type]} size={18} />}
              onClick={() => {
                close()
                insert(name)
              }}
            >
              {name}
            </PopupItem>
          ))
        }
      </PopupButton>
    </div>
  )
}

export function ActionEditor(props: {
  action: AutomationAction
  fields: readonly Field[]
  places: Places
  onChange: (action: AutomationAction) => void
  onRemove: (() => void) | undefined
}) {
  const { t } = useLocale()
  const { action, fields, places, onChange, onRemove } = props
  return (
    <section
      aria-label={t(actionLabel(action.type))}
      className="flex flex-col gap-3 rounded-2xl border-[1.5px] border-line p-4"
    >
      <header className="flex min-h-9 items-center gap-2 font-semibold">
        <span className="text-accent">
          <Icon name={ACTION_ICONS[action.type]} size={20} />
        </span>
        <span className="flex-1">{t(actionLabel(action.type))}</span>
        {onRemove && (
          <IconButton
            icon="close"
            label={t('automation.removeAction')}
            onClick={onRemove}
            className="-mr-2 size-9 text-muted"
          />
        )}
      </header>
      {action.type === 'message' &&
        (places.channels.length > 0 ? (
          <Select
            label={t('automation.channel')}
            options={places.channels}
            value={action.conversationId}
            onChange={(conversationId) => onChange({ ...action, conversationId })}
          />
        ) : (
          <p className="text-danger">{t('automation.noChannel')}</p>
        ))}
      {action.type === 'bot' &&
        (places.bots.length > 0 ? (
          <Select
            label={t('automation.bot')}
            options={places.bots}
            value={action.agentId}
            onChange={(agentId) => onChange({ ...action, agentId })}
          />
        ) : (
          <p className="text-danger">{t('automation.noBot')}</p>
        ))}
      {action.type === 'webhook' ? (
        <TextField
          label={t('automation.url')}
          type="url"
          placeholder="https://"
          value={action.url}
          onChange={(url) => onChange({ ...action, url: url.trim() })}
        />
      ) : (
        <Template
          label={t(action.type === 'bot' ? 'automation.task' : 'automation.text')}
          value={action.text}
          fields={fields}
          onChange={(text) => onChange({ ...action, text })}
        />
      )}
    </section>
  )
}
