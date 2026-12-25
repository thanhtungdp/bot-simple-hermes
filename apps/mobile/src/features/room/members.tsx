import { api, canManageChannel, type MemberChange } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { router } from 'expo-router'
import { type ReactNode, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useAct } from '../../lib/act'
import { useConfirm } from '../../lib/confirm'
import { useGo } from '../../lib/go'
import { useTask } from '../../lib/use-task'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { Button, IconButton } from '../../ui/button'
import { BotFace, PersonFace } from '../../ui/faces'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { AddMembers } from './add-members'
import { Section } from './section'

const useStyles = makeStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center' },
  main: {
    flex: 1,
    minHeight: 54,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  words: { flex: 1 },
}))

function Row(props: {
  face: ReactNode
  name: string
  detail?: string | undefined
  /** Bấm vào để nhắn riêng. */
  onOpen?: (() => void) | undefined
  onRemove?: (() => void) | undefined
}) {
  const { t } = useLocale()
  const styles = useStyles()
  return (
    <View style={styles.row}>
      <Press disabled={!props.onOpen} onPress={props.onOpen} style={styles.main}>
        {props.face}
        <View style={styles.words}>
          <Txt weight={600} numberOfLines={1}>
            {props.name}
          </Txt>
          {Boolean(props.detail) && (
            <Txt size={13} tone="muted" numberOfLines={1}>
              {props.detail}
            </Txt>
          )}
        </View>
      </Press>
      {props.onRemove && (
        <IconButton
          icon="close"
          label={t('channel.remove', { name: props.name })}
          onPress={props.onRemove}
        />
      )}
    </View>
  )
}

/** Bot và người trong kênh: thêm, đưa ra, hoặc bấm để nhắn riêng. */
export function Members({ conversation }: { conversation: Conversation }) {
  const { t } = useLocale()
  const me = useMe()
  const { accent } = useLook()
  const engine = useEngine()
  const act = useAct()
  const confirm = useConfirm()
  const go = useGo()
  const { busy, run } = useTask()
  const [adding, setAdding] = useState(false)
  const { id, agents, memberCount } = conversation
  const members = useChat((state) => state.members[id])
  const canManage = canManageChannel(me, conversation)
  const open = (find: () => Promise<string>) => () =>
    void act(async () => {
      const conversationId = await find()
      router.back()
      go.chat({ conversationId })
    })
  const remove = (name: string, change: MemberChange) =>
    canManage
      ? () =>
          confirm({
            title: t('channel.remove', { name }),
            action: t('common.delete'),
            onConfirm: () => void run(() => act(() => api.changeMembers(id, change))),
          })
      : undefined
  return (
    <Section
      title={t('channel.members')}
      icon="users"
      count={memberCount + agents.length}
      startOpen
    >
      {agents.length === 0 && (
        <Txt size={14} tone="muted">
          {t('channel.noBots')}
        </Txt>
      )}
      {agents.map((agent) => (
        <Row
          key={agent.id}
          face={<BotFace color={agent.color} shape={agent.shape} size={38} />}
          name={agent.name}
          detail={agent.role}
          onOpen={open(() => engine.openAgent(agent.id))}
          onRemove={remove(agent.name, { removeAgents: [agent.id] })}
        />
      ))}
      {!members && <ActivityIndicator color={accent} />}
      {members?.map((person) => {
        const mine = person.id === me.id
        return (
          <Row
            key={person.id}
            face={<PersonFace id={person.id} name={person.name} size={38} />}
            name={mine ? `${person.name} (${t('chat.you')})` : person.name}
            onOpen={mine ? undefined : open(() => engine.openPerson(person.id))}
            onRemove={mine ? undefined : remove(person.name, { removeUsers: [person.id] })}
          />
        )
      })}
      <Button small variant="secondary" icon="plus" loading={busy} onPress={() => setAdding(true)}>
        {t('channel.add')}
      </Button>
      {adding && (
        <AddMembers
          conversation={conversation}
          present={new Set([...agents, ...(members ?? [])].map((item) => item.id))}
          onClose={() => setAdding(false)}
        />
      )}
    </Section>
  )
}
