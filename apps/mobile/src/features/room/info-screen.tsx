import { activeRun, api, canManageChannel, runLabel, taskIds } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useAct } from '../../lib/act'
import { useConfirm } from '../../lib/confirm'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { ConversationFace } from '../../ui/faces'
import { Card, Screen } from '../../ui/screen'
import { ActionRow } from '../../ui/sheet'
import { Txt } from '../../ui/text'
import { Toggle } from '../../ui/toggle'
import { BoardSection } from './board-section'
import { BotPhoto } from './bot-photo'
import { EditChannel } from './edit-channel'
import { Members } from './members'
import { OptionSections } from './option-sections'
import { QuickActions } from './quick-actions'
import { SharedSections } from './shared-sections'

const useStyles = makeStyles((look) => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: 8 },
  words: { flex: 1 },
  state: {
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: look.secondary,
  },
  part: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: look.line, paddingHorizontal: 6 },
}))

function Info({ conversation }: { conversation: Conversation }) {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const act = useAct()
  const confirm = useConfirm()
  const styles = useStyles()
  const [editing, setEditing] = useState(false)
  const { id, title, agent, peer, topicsEnabled, agents, memberCount } = conversation
  const run = useChat((state) => activeRun(state.runs[id]))
  const channel = !agent && !peer
  const canManage = canManageChannel(me, conversation)
  const detail =
    agent?.role ??
    (peer ? t('person.direct') : t('channel.size', { people: memberCount, bots: agents.length }))
  const leave = () =>
    confirm({
      title: t('channel.leave'),
      body: t('channel.leaveConfirm'),
      action: t('channel.leave'),
      onConfirm: () =>
        void act(async () => {
          await api.changeMembers(id, { removeUsers: [me.id] })
          engine.trail.forget(id)
          router.dismissTo('/')
        }),
    })
  return (
    <Card>
      <View style={styles.head}>
        <ConversationFace conversation={conversation} run={run} size={56} />
        <View style={styles.words}>
          <Txt size={19} weight={700} numberOfLines={2}>
            {title}
          </Txt>
          {Boolean(detail) && (
            <Txt size={14} tone="muted" numberOfLines={2}>
              {detail}
            </Txt>
          )}
        </View>
        {agent && (
          <View style={styles.state}>
            <Txt size={13} weight={600} tone="accent">
              {t(run ? runLabel(run) : 'run.idle')}
            </Txt>
          </View>
        )}
        {agent && me.permissions.includes('agents.manage') && (
          <IconButton icon="image" label={t('bots.photoEdit')} onPress={() => setEditing(true)} />
        )}
        {channel && canManage && (
          <IconButton icon="pencil" label={t('channel.rename')} onPress={() => setEditing(true)} />
        )}
      </View>
      <QuickActions conversation={conversation} />
      {/* Gộp lại thì tin của mọi thread sẽ tràn vào Nhắn tin, nên còn thread thì không cho tắt. */}
      {!peer && taskIds(conversation).size === 0 && (
        <View style={styles.part}>
          <Toggle
            label={t('topic.section')}
            value={topicsEnabled}
            disabled={!canManage}
            onChange={(on) => void act(() => engine.changeConversation(api.setTopics(id, on)))}
          />
        </View>
      )}
      <View>
        {channel && <Members conversation={conversation} />}
        <BoardSection conversationId={id} />
        <SharedSections conversationId={id} />
        <OptionSections conversation={conversation} />
        {channel && (
          <View style={styles.part}>
            <ActionRow danger icon="signOut" label={t('channel.leave')} onPress={leave} />
          </View>
        )}
      </View>
      {editing &&
        (agent ? (
          <BotPhoto agent={agent} onClose={() => setEditing(false)} />
        ) : (
          <EditChannel conversation={conversation} onClose={() => setEditing(false)} />
        ))}
    </Card>
  )
}

/** Bấm vào tên trên đầu khung chat: đủ các mục như bảng thông tin trên web. */
export function InfoScreen() {
  const { t } = useLocale()
  const { id } = useLocalSearchParams<{ id: string }>()
  const conversation = useChat((state) => state.conversations.find((item) => item.id === id))
  const title = conversation?.agent
    ? 'chat.info'
    : conversation?.peer
      ? 'person.info'
      : 'channel.info'
  return <Screen title={t(title)}>{conversation && <Info conversation={conversation} />}</Screen>
}
