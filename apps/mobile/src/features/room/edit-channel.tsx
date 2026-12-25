import { CHANNEL_GRADIENTS, CHANNEL_SOLIDS } from '@simple/brand'
import { api } from '@simple/chat-core'
import type { ChannelLook, Conversation } from '@simple/contracts'
import { useState } from 'react'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { useTask } from '../../lib/use-task'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Button } from '../../ui/button'
import { ChannelFace } from '../../ui/faces'
import { Field } from '../../ui/field'
import { Press } from '../../ui/press'
import { Sheet } from '../../ui/sheet'
import { Txt } from '../../ui/text'
import { PhotoField } from './photo-field'

const ICONS = [
  ...['users', 'letters', '💼', '💰', '📦', '🚚', '🛒', '🏭', '🏠', '🧾', '📣', '📊'],
  ...['📅', '💡', '🛠️', '🎨', '💻', '🤝', '❤️', '⭐', '🚀', '🎉', '🔥', '🌱', '☕', '🎓'],
]
const COLORS = [
  ['channel.solid', Object.keys(CHANNEL_SOLIDS)],
  ['channel.gradient', Object.keys(CHANNEL_GRADIENTS)],
] as const

const useStyles = makeStyles((look) => ({
  page: { paddingHorizontal: 22, gap: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: 50,
    height: 50,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  on: { borderColor: look.accent },
}))

/** Đổi tên, biểu tượng và màu của kênh. Chưa chọn màu thì giữ hình mặc định theo theme. */
export function EditChannel({
  conversation,
  onClose,
}: {
  conversation: Conversation
  onClose: () => void
}) {
  const { t } = useLocale()
  const act = useAct()
  const styles = useStyles()
  const { busy, run } = useTask()
  const [title, setTitle] = useState(conversation.title)
  const [look, setLook] = useState(conversation.look)
  const { avatar } = conversation
  const icon = look?.icon ?? 'users'
  const color = look?.color ?? 'green'
  const names: Record<string, string> = {
    users: t('channel.iconUsers'),
    letters: t('channel.iconLetters'),
  }
  const save = () =>
    run(() =>
      act(async () => {
        await api.updateChannel(conversation.id, { title: title.trim(), look })
        onClose()
      }),
    )
  const cell = (label: string, on: boolean, next: ChannelLook | null) => (
    <Press
      key={label}
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={() => setLook(next)}
      style={[styles.cell, on && styles.on]}
    >
      <ChannelFace name={title} look={next} size={38} />
    </Press>
  )
  return (
    <Sheet title={t('channel.rename')} onClose={onClose}>
      <View style={styles.page}>
        <PhotoField
          hint={t('channel.photoHint')}
          preview={<ChannelFace name={title} look={look} avatar={avatar} size={76} />}
          hasPhoto={Boolean(avatar)}
          onSave={(image) => api.updateChannel(conversation.id, { avatar: image })}
        />
        <Field
          label={t('channel.name')}
          autoCapitalize="sentences"
          maxLength={120}
          value={title}
          onChangeText={setTitle}
        />
        <Button loading={busy} disabled={!title.trim()} onPress={save}>
          {t('common.save')}
        </Button>
        {!avatar &&
          COLORS.map(([group, colors], index) => (
            <View key={group}>
              <Txt size={14} weight={600}>
                {t(group)}
              </Txt>
              <View style={styles.grid}>
                {index === 0 && cell(t('channel.colorDefault'), look === null, null)}
                {colors.map((item, order) =>
                  cell(`${t(group)} ${order + 1}`, look?.color === item, { icon, color: item }),
                )}
              </View>
            </View>
          ))}
        {!avatar && (
          <View>
            <Txt size={14} weight={600}>
              {t('channel.icon')}
            </Txt>
            <View style={styles.grid}>
              {(ICONS.includes(icon) ? ICONS : [icon, ...ICONS]).map((item) =>
                cell(names[item] ?? item, icon === item, { icon: item, color }),
              )}
            </View>
          </View>
        )}
      </View>
    </Sheet>
  )
}
