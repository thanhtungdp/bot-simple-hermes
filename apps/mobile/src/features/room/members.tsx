import { api, canManageChannel, type MemberChange } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useAct } from '../../lib/act'
import { useConfirm } from '../../lib/confirm'
import { useGo } from '../../lib/go'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { Button, IconButton } from '../../ui/button'
import { BotFace, PersonFace } from '../../ui/faces'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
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

type Member = Conversation['agents'][number] | { id: string; name: string }

/** Bot rồi tới người trong kênh, kèm cách vẽ mỗi dòng: bấm để nhắn riêng, hoặc đưa ra khỏi kênh. */
export function useMembers(conversation: Conversation) {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const act = useAct()
  const confirm = useConfirm()
  const go = useGo()
  const { id, agents } = conversation
  const people = useChat((state) => state.members[id])
  const canManage = canManageChannel(me, conversation)
  const open = (find: () => Promise<string>) => () =>
    void act(async () => {
      const conversationId = await find()
      router.dismissTo('/')
      go.chat({ conversationId })
    })
  const remove = (name: string, change: MemberChange) =>
    canManage
      ? () =>
          confirm({
            title: t('channel.remove', { name }),
            action: t('common.delete'),
            onConfirm: () => void act(() => api.changeMembers(id, change)),
          })
      : undefined
  const row = (item: Member) => {
    if ('shape' in item) {
      return (
        <Row
          face={<BotFace color={item.color} shape={item.shape} avatar={item.avatar} size={38} />}
          name={item.name}
          detail={item.role}
          onOpen={open(() => engine.openAgent(item.id))}
          onRemove={remove(item.name, { removeAgents: [item.id] })}
        />
      )
    }
    const mine = item.id === me.id
    return (
      <Row
        face={<PersonFace id={item.id} name={item.name} size={38} />}
        name={mine ? `${item.name} (${t('chat.you')})` : item.name}
        onOpen={mine ? undefined : open(() => engine.openPerson(item.id))}
        onRemove={mine ? undefined : remove(item.name, { removeUsers: [item.id] })}
      />
    )
  }
  return { all: people && ([...agents, ...people] as Member[]), row }
}

/** Nhóm đông thì ở đây chỉ hiện vài dòng đầu, danh sách đủ nằm ở trang riêng có ô tìm. */
const FEW = 8

export function Members({ conversation }: { conversation: Conversation }) {
  const { t } = useLocale()
  const { accent } = useLook()
  const { all, row } = useMembers(conversation)
  const { id, agents, memberCount } = conversation
  const count = memberCount + agents.length
  const params = { id }
  return (
    <Section title={t('channel.members')} icon="users" count={count} startOpen>
      <Button
        small
        variant="secondary"
        icon="plus"
        onPress={() => router.push({ pathname: '/add/[id]', params })}
      >
        {t('channel.add')}
      </Button>
      {!all && <ActivityIndicator color={accent} />}
      {all?.slice(0, FEW).map((item) => (
        <View key={item.id}>{row(item)}</View>
      ))}
      {all && all.length > FEW && (
        <Button
          small
          variant="quiet"
          onPress={() => router.push({ pathname: '/members/[id]', params })}
        >
          {t('channel.allMembers', { count: all.length })}
        </Button>
      )}
    </Section>
  )
}
