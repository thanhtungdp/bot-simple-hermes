import { api, describeError } from '@simple/chat-core'
import type { Topic } from '@simple/contracts'
import { Button, Dialog, RadioCards, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'

const ICONS = [
  ...['💬', '📌', '💰', '📦', '🧾', '🚚', '🤝', '📣'],
  ...['📊', '📅', '💡', '🛠️', '🎨', '📷', '🎉', '🔥'],
]

/** Tạo topic mới, hoặc sửa tên và biểu tượng của topic đang có. */
export function TopicDialog({
  conversationId,
  topic,
  onClose,
  prepare,
  onCreated,
}: {
  conversationId: string
  topic?: Topic
  onClose: () => void
  /** Việc cần xong trước khi tạo, như bật chia topic. */
  prepare?: () => Promise<void>
  onCreated?: (topic: Topic) => void
}) {
  const { t } = useLocale()
  const [title, setTitle] = useState(topic?.title ?? '')
  const [icon, setIcon] = useState(topic?.icon ?? ICONS[0] ?? '')
  const { busy, error, run } = useTask()
  const icons = ICONS.includes(icon) ? ICONS : [icon, ...ICONS]
  const task = topic?.task === true
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const values = { title: title.trim(), icon }
      if (topic) await api.updateTopic(topic.id, values)
      else {
        await prepare?.()
        onCreated?.(await api.createTopic(conversationId, values))
      }
      onClose()
    })
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title={t(task ? 'work.rename' : topic ? 'topic.edit' : 'topic.new')}
      closeLabel={t('common.close')}
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          label={t(task ? 'work.name' : 'topic.name')}
          required
          maxLength={80}
          value={title}
          onChange={setTitle}
        />
        {!task && (
          <RadioCards
            hideLabels
            columns={4}
            label={t('topic.icon')}
            options={icons.map((value) => ({
              value,
              label: value,
              preview: <span className="text-2xl leading-none">{value}</span>,
            }))}
            value={icon}
            onChange={setIcon}
          />
        )}
        <FormError message={error ? describeError(t, error) : undefined} />
        <Button type="submit" loading={busy} disabled={!title.trim()}>
          {t(topic ? 'common.save' : 'topic.create')}
        </Button>
      </form>
    </Dialog>
  )
}
