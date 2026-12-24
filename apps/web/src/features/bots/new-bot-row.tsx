import { BotFace, Icon, IconButton, Spinner, TextArea, TextField } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'
import { describeError } from '../../lib/describe-error'
import type { NewBot } from './use-make-bots'

const MOODS = { ready: 'idle', making: 'working', done: 'done', failed: 'ask' } as const

function RowState({ state, onRemove }: { state: NewBot['state']; onRemove: () => void }) {
  const { t } = useLocale()
  if (state === 'making') return <Spinner />
  if (state === 'done') {
    return (
      <span className="flex items-center gap-1 px-2 text-sm font-semibold text-accent">
        <Icon name="check" size={18} />
        {t('make.made')}
      </span>
    )
  }
  return (
    <IconButton icon="close" label={t('make.remove')} onClick={onRemove} className="text-muted" />
  )
}

/** Một bot trong danh sách, bấm vào để sửa trước khi tạo. */
export function NewBotRow(props: {
  bot: NewBot
  locked: boolean
  onChange: (next: Partial<NewBot>) => void
  onRemove: () => void
}) {
  const { t } = useLocale()
  const { bot, locked, onChange, onRemove } = props
  const [open, setOpen] = useState(!bot.name)
  const editable = !locked && bot.state !== 'done'
  return (
    <li className="rounded-2xl bg-row">
      <div className="flex min-h-15 items-center gap-1 pr-2">
        <button
          type="button"
          disabled={!editable}
          aria-expanded={editable && open}
          onClick={() => setOpen(!open)}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl py-2.5 pl-4 text-left"
        >
          <BotFace color={bot.color} shape={bot.shape} mood={MOODS[bot.state]} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{bot.name || t('make.unnamed')}</span>
            <span className="line-clamp-2 text-sm text-muted">{bot.role}</span>
          </span>
          {editable && (
            <span className="text-muted">
              <Icon name="pencil" size={18} />
            </span>
          )}
        </button>
        <RowState state={bot.state} onRemove={onRemove} />
      </div>
      {bot.state === 'failed' && (
        <p role="alert" className="px-4 pb-3 text-sm text-danger">
          {describeError(t, bot.error)}
        </p>
      )}
      {editable && open && (
        <div className="flex flex-col gap-4 px-4 pt-1 pb-4">
          <TextField
            label={t('bots.name')}
            required
            maxLength={60}
            value={bot.name}
            onChange={(name) => onChange({ name })}
          />
          <TextField
            label={t('bots.role')}
            placeholder={t('bots.roleExample')}
            maxLength={120}
            value={bot.role}
            onChange={(role) => onChange({ role })}
          />
          <TextArea
            label={t('bots.instructions')}
            placeholder={t('bots.instructionsExample')}
            maxLength={20_000}
            value={bot.instructions}
            onChange={(instructions) => onChange({ instructions })}
          />
        </div>
      )}
    </li>
  )
}
