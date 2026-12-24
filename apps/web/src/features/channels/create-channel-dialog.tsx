import { Button, Dialog, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { NOBODY, PeoplePicker } from './people-picker'

export function CreateChannelDialog({ onClose }: { onClose: () => void }) {
  const { t } = useLocale()
  const engine = useEngine()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [picked, setPicked] = useState(NOBODY)
  const { busy, error, run } = useTask()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const { id } = await api.createChannel({
        title: title.trim(),
        memberIds: picked.users,
        agentIds: picked.agents,
      })
      await engine.refreshConversations()
      navigate(`/c/${id}`)
      onClose()
    })
  }
  return (
    <Dialog open onClose={onClose} title={t('channel.create')} closeLabel={t('common.close')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          label={t('channel.name')}
          placeholder={t('channel.nameExample')}
          required
          maxLength={120}
          value={title}
          onChange={setTitle}
        />
        <PeoplePicker value={picked} onChange={setPicked} />
        <FormError message={error ? describeError(t, error) : undefined} />
        <Button type="submit" loading={busy}>
          {t('channel.create')}
        </Button>
      </form>
    </Dialog>
  )
}
