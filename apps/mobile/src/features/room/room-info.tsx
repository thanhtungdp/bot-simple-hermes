import { api, canManageChannel } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { useGo } from '../../lib/go'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles } from '../../state/theme'
import { BotFace, ConversationFace, PersonFace } from '../../ui/faces'
import { Press } from '../../ui/press'
import { Sheet } from '../../ui/sheet'
import { Txt } from '../../ui/text'
import { Toggle } from '../../ui/toggle'

const useStyles = makeStyles((look) => ({
  page: { paddingHorizontal: 20 },
  head: { alignItems: 'center', gap: 6, paddingVertical: 14 },
  center: { textAlign: 'center' },
  people: { marginTop: 10, paddingTop: 12, borderTopWidth: 1, borderColor: look.line },
  person: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
}))

function Members({ conversation, onClose }: { conversation: Conversation; onClose: () => void }) {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const act = useAct()
  const go = useGo()
  const styles = useStyles()
  const members = useChat((state) => state.members[conversation.id])
  /** Đóng tấm này trước, vì mở cuộc trò chuyện khác thì nó không còn đúng chỗ. */
  const open = (find: () => Promise<string>) => () =>
    act(async () => {
      const conversationId = await find()
      onClose()
      go.chat({ conversationId })
    })
  return (
    <View style={styles.people}>
      <Txt size={14} weight={600} tone="muted">
        {t('channel.members')}
      </Txt>
      {conversation.agents.map(({ id, name, role, color, shape }) => (
        <Press key={id} onPress={open(() => engine.openAgent(id))} style={styles.person}>
          <BotFace color={color} shape={shape} size={36} />
          <Txt weight={600}>{name}</Txt>
          <Txt size={14} tone="muted" numberOfLines={1} style={{ flex: 1 }}>
            {role}
          </Txt>
        </Press>
      ))}
      {members?.map(({ id, name }) => (
        <Press
          key={id}
          disabled={id === me.id}
          onPress={id === me.id ? undefined : open(() => engine.openPerson(id))}
          style={styles.person}
        >
          <PersonFace id={id} name={name} size={36} />
          <Txt weight={600}>{id === me.id ? t('chat.you') : name}</Txt>
        </Press>
      ))}
    </View>
  )
}

/** Bấm vào tên trên đầu khung chat: thông báo, ghim, dịch, topic và thành viên. */
export function RoomInfo({
  conversation,
  onClose,
}: {
  conversation: Conversation
  onClose: () => void
}) {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const act = useAct()
  const styles = useStyles()
  const { id, title, agent, peer, muted, pinned, topicsEnabled, agents, memberCount } = conversation
  const translating = useChat((state) => state.autoTranslate.includes(id))
  const detail =
    agent?.role ??
    (peer ? t('person.direct') : t('channel.size', { people: memberCount, bots: agents.length }))
  const change = (task: () => Promise<Conversation>) =>
    void act(() => engine.changeConversation(task()))
  return (
    <Sheet onClose={onClose}>
      <View style={styles.page}>
        <View style={styles.head}>
          <ConversationFace conversation={conversation} size={76} />
          <Txt size={20} weight={700} style={styles.center}>
            {title}
          </Txt>
          <Txt size={14} tone="muted" style={styles.center}>
            {detail}
          </Txt>
        </View>
        <Toggle
          icon="bellOff"
          label={t('room.mute')}
          value={muted}
          onChange={(on) => change(() => api.setPreferences(id, { muted: on }))}
        />
        <Toggle
          icon="pin"
          label={t('room.pin')}
          value={pinned}
          onChange={(on) => change(() => api.setPreferences(id, { pinned: on }))}
        />
        <Toggle
          icon="translate"
          label={t('translate.auto')}
          value={translating}
          onChange={(on) => engine.translator.setAuto(id, on)}
        />
        {!peer && (agent || canManageChannel(me, conversation)) && (
          <Toggle
            icon="topics"
            label={t('topic.enable')}
            hint={t(agent ? 'topic.enableBotHint' : 'topic.enableHint')}
            value={topicsEnabled}
            onChange={(on) => change(() => api.setTopics(id, on))}
          />
        )}
        {!agent && !peer && <Members conversation={conversation} onClose={onClose} />}
      </View>
    </Sheet>
  )
}
