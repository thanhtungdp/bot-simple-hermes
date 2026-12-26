import { api, type Contact, describeError, idsOf } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { Button, ChannelFace, Dialog, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { ImageField } from '../settings/image-field'
import { ChannelLookFields } from './channel-look-fields'
import { PeoplePicker } from './people-picker'

const AVATAR_PX = 512

interface Props {
  conversation: Conversation
  onClose: () => void
}

export function AddToChannelDialog({
  conversation,
  present,
  onClose,
}: Props & { present: ReadonlySet<string> }) {
  const { t } = useLocale()
  const [picked, setPicked] = useState<readonly Contact[]>([])
  const { busy, error, run } = useTask()
  const add = () =>
    run(async () => {
      await api.changeMembers(conversation.id, {
        addUsers: idsOf(picked, 'person'),
        addAgents: idsOf(picked, 'agent'),
      })
      onClose()
    })
  return (
    <Dialog open tall onClose={onClose} title={t('channel.add')} closeLabel={t('common.close')}>
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-6 pb-6">
        <p className="text-muted text-sm">{t('channel.addHint')}</p>
        <PeoplePicker picked={picked} onChange={setPicked} present={present} />
        <FormError message={error ? describeError(t, error) : undefined} />
        <Button loading={busy} disabled={picked.length === 0} onClick={add}>
          {picked.length > 0 ? `${t('channel.add')} (${picked.length})` : t('channel.add')}
        </Button>
      </div>
    </Dialog>
  )
}

export function RenameChannelDialog({ conversation, onClose }: Props) {
  const { t } = useLocale()
  const [title, setTitle] = useState(conversation.title)
  const [look, setLook] = useState(conversation.look)
  const [avatar, setAvatar] = useState(conversation.avatar)
  const { busy, error, run } = useTask()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      await api.updateChannel(conversation.id, { title: title.trim(), look })
      onClose()
    })
  }
  return (
    <Dialog open onClose={onClose} title={t('channel.rename')} closeLabel={t('common.close')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          label={t('channel.name')}
          required
          maxLength={120}
          value={title}
          onChange={setTitle}
        />
        <ImageField
          label={t('channel.photo')}
          maxPx={AVATAR_PX}
          hasImage={Boolean(avatar)}
          onSave={async (image) => {
            const saved = await api.updateChannel(conversation.id, { avatar: image })
            setAvatar(saved.avatar)
          }}
          preview={<ChannelFace name={title} look={look} avatar={avatar} size={72} />}
        />
        {!avatar && <ChannelLookFields name={title} value={look} onChange={setLook} />}
        <FormError message={error ? describeError(t, error) : undefined} />
        <Button type="submit" loading={busy}>
          {t('common.save')}
        </Button>
      </form>
    </Dialog>
  )
}
