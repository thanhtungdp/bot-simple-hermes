import { describeError } from '@simple/chat-core'
import { Button, TextField, toast } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useTask } from '../../../lib/use-task'

/** Ô đổi tên, nút lưu chỉ hiện khi tên đã khác. */
export function NameSection(props: {
  label: string
  name: string
  onSave: (name: string) => Promise<void>
}) {
  const { t } = useLocale()
  const [name, setName] = useState(props.name)
  const { busy, error, run } = useTask()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      await props.onSave(name.trim())
      toast(t('common.saved'))
    })
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField
        label={props.label}
        value={name}
        onChange={setName}
        maxLength={80}
        required
        error={error ? describeError(t, error) : undefined}
      />
      {name.trim() !== props.name && (
        <Button type="submit" loading={busy} className="self-start">
          {t('common.save')}
        </Button>
      )}
    </form>
  )
}
