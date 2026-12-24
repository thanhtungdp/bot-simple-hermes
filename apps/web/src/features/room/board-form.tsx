import type { BoardKind } from '@simple/contracts'
import { Button, Dialog, IconButton, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'

export type FormKind = Exclude<BoardKind, 'pin'>

const HOUR = 3_600_000
const MAX_OPTIONS = 10

/** Giờ trên máy người dùng, đúng dạng mà ô chọn ngày giờ cần. */
const localInput = (at: number) => {
  const date = new Date(at)
  return new Date(at - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}
const nextHour = () => localInput(Math.ceil((Date.now() + HOUR / 2) / HOUR) * HOUR)

export function BoardForm({
  kind,
  conversationId,
  onClose,
}: {
  kind: FormKind
  conversationId: string
  onClose: () => void
}) {
  const { t } = useLocale()
  const [text, setText] = useState('')
  const [due, setDue] = useState(nextHour)
  const [options, setOptions] = useState(['', ''])
  const { busy, error, run } = useTask()
  const filled = options.map((option) => option.trim()).filter(Boolean)
  const ready =
    text.trim() && (kind !== 'poll' || filled.length > 1) && (kind !== 'reminder' || due)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      await api.addToBoard(conversationId, {
        kind,
        text: text.trim(),
        ...(kind === 'poll' && { options: filled }),
        ...(kind === 'reminder' && { dueAt: new Date(due).toISOString() }),
      })
      onClose()
    })
  }
  return (
    <Dialog open onClose={onClose} title={t(`board.new.${kind}`)} closeLabel={t('common.close')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          label={t(`board.text.${kind}`)}
          value={text}
          onChange={setText}
          maxLength={1000}
          autoFocus
        />
        {kind === 'reminder' && (
          <TextField
            label={t('board.when')}
            hint={t('board.whenHint')}
            type="datetime-local"
            min={localInput(Date.now())}
            value={due}
            onChange={setDue}
          />
        )}
        {kind === 'poll' &&
          options.map((option, index) => (
            <TextField
              key={index}
              label={t('board.option', { number: index + 1 })}
              value={option}
              onChange={(value) => setOptions(options.with(index, value))}
              maxLength={200}
              trailing={
                options.length > 2 && (
                  <IconButton
                    icon="close"
                    label={t('common.delete')}
                    className="text-muted"
                    onClick={() => setOptions(options.toSpliced(index, 1))}
                  />
                )
              }
            />
          ))}
        {kind === 'poll' && options.length < MAX_OPTIONS && (
          <Button variant="quiet" icon="plus" onClick={() => setOptions([...options, ''])}>
            {t('board.addOption')}
          </Button>
        )}
        <FormError message={error ? describeError(t, error) : undefined} />
        <Button type="submit" loading={busy} disabled={!ready}>
          {t('common.save')}
        </Button>
      </form>
    </Dialog>
  )
}
