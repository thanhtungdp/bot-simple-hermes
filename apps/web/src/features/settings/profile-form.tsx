import type { Me } from '@simple/contracts'
import { Avatar, Button, TextField, toast } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useSession } from '../../app/session'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { ImageField } from './image-field'

const AVATAR_PX = 512

/** Hồ sơ người khác nhìn thấy. */
export function ProfileForm({ me }: { me: Me }) {
  const { t } = useLocale()
  const engine = useEngine()
  const { refresh } = useSession()
  const [name, setName] = useState(me.name)
  // Hồ sơ lưu sẵn trên máy từ bản cũ chưa có các mục này.
  const [title, setTitle] = useState(me.title ?? '')
  const [phone, setPhone] = useState(me.phone ?? '')
  const { busy, error, run } = useTask()

  const save = async (change: Parameters<typeof api.updateProfile>[0]) => {
    await api.updateProfile(change)
    await Promise.all([refresh(), engine.loadPeople()])
    toast(t('common.saved'))
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(() => save({ name: name.trim(), title: title.trim(), phone: phone.trim() }))
  }
  return (
    <div className="flex flex-col gap-6">
      <ImageField
        label={t('profile.avatar')}
        hint={t('profile.avatarHint')}
        maxPx={AVATAR_PX}
        hasImage={Boolean(me.avatar)}
        onSave={(avatar) => save({ avatar })}
        preview={
          <Avatar
            name={me.name}
            size={72}
            image={me.avatar ? `/v1/avatars/${me.avatar}` : undefined}
          />
        }
      />
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          label={t('setup.name')}
          autoComplete="name"
          required
          maxLength={80}
          value={name}
          onChange={setName}
        />
        <TextField
          label={t('profile.title')}
          placeholder={t('profile.titleExample')}
          autoComplete="organization-title"
          maxLength={80}
          value={title}
          onChange={setTitle}
        />
        <TextField
          label={t('profile.phone')}
          type="tel"
          autoComplete="tel"
          maxLength={30}
          value={phone}
          onChange={setPhone}
        />
        <TextField label={t('login.email')} value={me.email} disabled onChange={() => {}} />
        <FormError message={error ? describeError(t, error) : undefined} />
        <Button type="submit" loading={busy} className="self-start max-[599px]:self-stretch">
          {t('common.save')}
        </Button>
      </form>
    </div>
  )
}
