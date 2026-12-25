import { LegendList } from '@legendapp/list/react-native'
import { api } from '@simple/chat-core'
import type { Agent, Colleague } from '@simple/contracts'
import { searchKey } from '@simple/i18n'
import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAct } from '../../lib/act'
import { useGo } from '../../lib/go'
import { useTask } from '../../lib/use-task'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { Button } from '../../ui/button'
import { BotFace, PersonFace } from '../../ui/faces'
import { Field } from '../../ui/field'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Screen } from '../../ui/screen'
import { Txt } from '../../ui/text'

type Someone = { kind: 'agent'; who: Agent } | { kind: 'person'; who: Colleague }

const useStyles = makeStyles((look) => ({
  head: { paddingHorizontal: 14, paddingBottom: 10, gap: 12 },
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
  },
  words: { flex: 1 },
  box: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: look.fieldLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  on: { backgroundColor: look.accent, borderColor: look.accent },
  foot: { paddingHorizontal: 14, paddingTop: 10 },
}))

/** Chọn một bot hay một người để nhắn riêng, hoặc chọn nhiều để lập kênh nhóm. */
export function NewChatScreen() {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const act = useAct()
  const go = useGo()
  const look = useLook()
  const styles = useStyles()
  const { bottom } = useSafeAreaInsets()
  const agents = useChat((state) => state.agents)
  const people = useChat((state) => state.people)
  const [search, setSearch] = useState('')
  const [title, setTitle] = useState('')
  const [picked, setPicked] = useState<ReadonlySet<string>>()
  const { busy, run } = useTask()
  const mayGroup = me.permissions.includes('channels.create')

  const key = searchKey(search.trim())
  const everyone: Someone[] = [
    ...agents.filter(({ enabled }) => enabled).map((who) => ({ kind: 'agent' as const, who })),
    ...Object.values(people)
      .filter(({ id }) => id !== me.id)
      .map((who) => ({ kind: 'person' as const, who })),
  ]
  const shown = everyone.filter(({ who }) => searchKey(who.name).includes(key))

  const open = (find: () => Promise<string>) =>
    run(() =>
      act(async () => {
        const conversationId = await find()
        router.back()
        go.chat({ conversationId })
      }),
    )
  const choose = ({ kind, who: { id } }: Someone) => {
    if (!picked)
      return open(() => (kind === 'agent' ? engine.openAgent(id) : engine.openPerson(id)))
    const next = new Set(picked)
    if (!next.delete(id)) next.add(id)
    setPicked(next)
  }
  const create = () =>
    open(async () => {
      const chosen = (kind: Someone['kind']) =>
        everyone.flatMap((item) =>
          item.kind === kind && picked?.has(item.who.id) ? item.who.id : [],
        )
      const { id } = await api.createChannel({
        title: title.trim(),
        memberIds: chosen('person'),
        agentIds: chosen('agent'),
      })
      await engine.refreshConversations()
      return id
    })
  return (
    <Screen fill title={t(picked ? 'channel.create' : 'chat.new')}>
      <KeyboardAvoidingView behavior="padding" style={styles.words}>
        <View style={styles.head}>
          {picked && (
            <Field
              label={t('channel.name')}
              placeholder={t('channel.nameExample')}
              autoCapitalize="sentences"
              maxLength={120}
              value={title}
              onChangeText={setTitle}
            />
          )}
          <Field label={t('channel.find')} value={search} onChangeText={setSearch} />
          {!picked && mayGroup && (
            <Button variant="secondary" icon="users" onPress={() => setPicked(new Set())}>
              {t('channel.create')}
            </Button>
          )}
        </View>
        <LegendList
          data={shown}
          extraData={picked}
          keyExtractor={({ who }) => who.id}
          estimatedItemSize={64}
          recycleItems
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: picked ? 0 : bottom + 12 }}
          ListEmptyComponent={
            <Txt tone="muted" style={{ padding: 24, textAlign: 'center' }}>
              {t('chat.noResult')}
            </Txt>
          }
          renderItem={({ item }) => {
            const on = picked?.has(item.who.id) ?? false
            const { id, name } = item.who
            const detail = item.kind === 'agent' ? item.who.role : item.who.title
            return (
              <Press
                disabled={busy}
                accessibilityState={picked && { checked: on }}
                onPress={() => choose(item)}
                style={styles.row}
              >
                {item.kind === 'agent' ? (
                  <BotFace color={item.who.color} shape={item.who.shape} />
                ) : (
                  <PersonFace id={id} name={name} />
                )}
                <View style={styles.words}>
                  <Txt weight={600} numberOfLines={1}>
                    {name}
                  </Txt>
                  {Boolean(detail) && (
                    <Txt size={14} tone="muted" numberOfLines={1}>
                      {detail}
                    </Txt>
                  )}
                </View>
                {picked && (
                  <View style={[styles.box, on && styles.on]}>
                    {on && <Icon name="check" size={14} color={look.onAccent} />}
                  </View>
                )}
              </Press>
            )
          }}
        />
        {picked && (
          <View style={[styles.foot, { paddingBottom: bottom + 12 }]}>
            <Button loading={busy} disabled={!title.trim()} onPress={create}>
              {t('channel.create')}
            </Button>
          </View>
        )}
      </KeyboardAvoidingView>
    </Screen>
  )
}
