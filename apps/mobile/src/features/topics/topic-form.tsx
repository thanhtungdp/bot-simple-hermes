import { api } from '@simple/chat-core'
import type { Topic } from '@simple/contracts'
import { useState } from 'react'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { useTask } from '../../lib/use-task'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Button } from '../../ui/button'
import { EmojiGrid } from '../../ui/emoji-grid'
import { Field } from '../../ui/field'
import { Sheet } from '../../ui/sheet'

const ICONS = [
  ...['💬', '📌', '💰', '📦', '🧾', '🚚', '🤝', '📣'],
  ...['📊', '📅', '💡', '🛠️', '🎨', '📷', '🎉', '🔥'],
]

const useStyles = makeStyles(() => ({ form: { paddingHorizontal: 22, gap: 16 } }))

/** Tạo topic mới, hoặc sửa tên và biểu tượng của topic đang có. */
export function TopicForm({
  conversationId,
  topic,
  onClose,
  onCreated,
}: {
  conversationId: string
  topic?: Topic
  onClose: () => void
  onCreated?: (topic: Topic) => void
}) {
  const { t } = useLocale()
  const act = useAct()
  const styles = useStyles()
  const [title, setTitle] = useState(topic?.title ?? '')
  const [icon, setIcon] = useState(topic?.icon ?? ICONS[0] ?? '')
  const { busy, run } = useTask()
  const submit = () =>
    run(() =>
      act(async () => {
        const values = { title: title.trim(), icon }
        if (!values.title) return
        if (topic) await api.updateTopic(topic.id, values)
        else onCreated?.(await api.createTopic(conversationId, values))
        onClose()
      }),
    )
  return (
    <Sheet title={t(topic ? 'topic.edit' : 'topic.new')} onClose={onClose}>
      <View style={styles.form}>
        <Field
          label={t('topic.name')}
          autoCapitalize="sentences"
          autoFocus={!topic}
          maxLength={80}
          value={title}
          onChangeText={setTitle}
          onSubmitEditing={submit}
        />
        <Button loading={busy} disabled={!title.trim()} onPress={submit}>
          {t(topic ? 'common.save' : 'topic.create')}
        </Button>
        <EmojiGrid
          label={t('topic.icon')}
          options={ICONS.includes(icon) ? ICONS : [icon, ...ICONS]}
          value={icon}
          onChange={setIcon}
        />
      </View>
    </Sheet>
  )
}
