import { api, describeError } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { Button, ChannelFace, Dialog, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { ImageField } from '../settings/image-field'
import { ChannelLookFields } from './channel-look-fields'
import { NOBODY, PeoplePicker } from './people-picker'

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
  const [picked, setPicked] = useState(NOBODY)
  const { busy, error, run } = useTask()
  const add = () =>
    run(async () => {
      await api.changeMembers(conversation.id, {
        addUsers: picked.users,
        addAgents: picked.agents,
      })
      onClose()
    })
  return (
    <Dialog open onClose={onClose} title={t('channel.add')} closeLabel={t('common.close')}>
      <div className="flex flex-col gap-4">
        <p className="text-muted">{t('channel.addHint')}</p>
        <PeoplePicker value={picked} onChange={setPicked} present={present} />
        <FormError message={error ? describeError(t, error) : undefined} />
        <Button
          loading={busy}
          disabled={picked.users.length + picked.agents.length === 0}
          onClick={add}
        >
          {t('channel.add')}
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
          hint={t('channel.photoHint')}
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
