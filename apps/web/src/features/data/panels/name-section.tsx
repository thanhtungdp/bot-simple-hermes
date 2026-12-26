import { describeError } from '@simple/chat-core'
import type { Look } from '@simple/contracts'
import { Button, TextField, toast } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useTask } from '../../../lib/use-task'
import { lookOf } from '../look'
import { LookPicker } from './look-picker'

/** Icon và ô đổi tên, nút lưu chỉ hiện khi tên đã khác. */
export function NameSection(props: {
  label: string
  item: { id: string; name: string; look: Look | null }
  fallback?: Look['icon']
  onSave: (change: { name?: string; look?: Look | null }) => Promise<void>
}) {
  const { t } = useLocale()
  const { item, onSave } = props
  const [name, setName] = useState(item.name)
  const { busy, error, run } = useTask()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      await onSave({ name: name.trim() })
      toast(t('common.saved'))
    })
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <div className="pt-7">
          <LookPicker
            look={lookOf(item, props.fallback)}
            auto={!item.look}
            onChange={(look) => void run(() => onSave({ look }))}
          />
        </div>
        <div className="min-w-0 flex-1">
          <TextField
            label={props.label}
            value={name}
            onChange={setName}
            maxLength={80}
            required
            error={error ? describeError(t, error) : undefined}
          />
        </div>
      </div>
      {name.trim() !== item.name && (
        <Button type="submit" loading={busy} className="self-start">
          {t('common.save')}
        </Button>
      )}
    </form>
  )
}
