import { api, type Contact, describeError, idsOf } from '@simple/chat-core'
import { Button, Dialog, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { PeoplePicker } from './people-picker'

export function CreateChannelDialog({ onClose }: { onClose: () => void }) {
  const { t } = useLocale()
  const engine = useEngine()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [picked, setPicked] = useState<readonly Contact[]>([])
  const { busy, error, run } = useTask()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const { id } = await api.createChannel({
        title: title.trim(),
        memberIds: idsOf(picked, 'person'),
        agentIds: idsOf(picked, 'agent'),
      })
      await engine.refreshConversations()
      navigate(`/c/${id}`)
      onClose()
    })
  }
  return (
    <Dialog open tall onClose={onClose} title={t('channel.create')} closeLabel={t('common.close')}>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col gap-3 px-6 pb-6">
        <TextField
          label={t('channel.name')}
          placeholder={t('channel.nameExample')}
          required
          maxLength={120}
          value={title}
          onChange={setTitle}
        />
        <h3 className="flex items-center gap-2 pt-1 font-semibold text-sm">
          <span className="flex-1">{t('channel.members')}</span>
          {picked.length > 0 && (
            <span className="font-normal text-muted">
              {t('channel.picked', { count: picked.length })}
            </span>
          )}
        </h3>
        <PeoplePicker picked={picked} onChange={setPicked} />
        <FormError message={error ? describeError(t, error) : undefined} />
        <Button type="submit" loading={busy}>
          {t('channel.create')}
        </Button>
      </form>
    </Dialog>
  )
}
