import { api } from '@simple/chat-core'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { BackHandler, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAct } from '../../lib/act'
import { useGo } from '../../lib/go'
import { useTask } from '../../lib/use-task'
import { useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Button } from '../../ui/button'
import { Field } from '../../ui/field'
import { BottomBar, Screen } from '../../ui/screen'
import { Txt } from '../../ui/text'
import { ContactList, Face } from '../people/contact-list'
import { PickedStrip } from '../people/picked-strip'
import { toggled } from '../people/toggled'
import { type Contact, idsOf, useContacts } from '../people/use-contacts'

type Step = 'one' | 'pick' | 'name'

const useStyles = makeStyles(() => ({
  naming: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingBottom: 16,
    gap: 14,
  },
  faces: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  member: { width: 70, alignItems: 'center', gap: 4 },
}))

/** Một nhóm lớn chỉ cần thấy vài khuôn mặt, phần còn lại là con số. */
const FACES = 24

/** Bước cuối: đặt tên. Bàn phím mở sẵn, nút tạo nằm ngay trên bàn phím. */
function Naming(props: {
  picked: readonly Contact[]
  title: string
  onTitle: (title: string) => void
  onSubmit: () => void
}) {
  const { t } = useLocale()
  const styles = useStyles()
  const { picked, title } = props
  const more = picked.length - FACES
  return (
    <ScrollView
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.naming}
    >
      <Field
        autoFocus
        label={t('channel.name')}
        placeholder={t('channel.nameExample')}
        autoCapitalize="sentences"
        maxLength={120}
        returnKeyType="done"
        value={title}
        onChangeText={props.onTitle}
        onSubmitEditing={props.onSubmit}
      />
      <Txt size={14} weight={700} tone="muted">
        {t('channel.picked', { count: picked.length })}
      </Txt>
      <View style={styles.faces}>
        {picked.slice(0, FACES).map((item) => (
          <View key={item.id} style={styles.member}>
            <Face item={item} size={46} />
            <Txt size={12} numberOfLines={1}>
              {item.name}
            </Txt>
          </View>
        ))}
      </View>
      {more > 0 && <Txt tone="muted">{`+${more}`}</Txt>}
    </ScrollView>
  )
}

/** Bấm một bot hay một người là vào nhắn riêng ngay. Kênh nhóm thì chọn người trước, đặt tên sau. */
export function NewChatScreen() {
  const { t } = useLocale()
  const engine = useEngine()
  const act = useAct()
  const go = useGo()
  const { bottom } = useSafeAreaInsets()
  const contacts = useContacts()
  const { group } = useLocalSearchParams<{ group?: string }>()
  const [step, setStep] = useState<Step>(group ? 'pick' : 'one')
  const [picked, setPicked] = useState<readonly Contact[]>([])
  const [title, setTitle] = useState('')
  const { busy, run } = useTask()
  const name = title.trim()

  const back = () => {
    if (step === 'name') setStep('pick')
    else router.back()
  }
  useEffect(() => {
    if (step !== 'name') return
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep('pick')
      return true
    })
    return () => handler.remove()
  }, [step])

  const open = (find: () => Promise<string>) =>
    run(() =>
      act(async () => {
        const conversationId = await find()
        router.back()
        go.chat({ conversationId })
      }),
    )
  const choose = (item: Contact) => {
    if (step === 'pick') return setPicked(toggled(item))
    const { id, kind } = item
    void open(() => (kind === 'agent' ? engine.openAgent(id) : engine.openPerson(id)))
  }
  const create = () => {
    if (!name || busy) return
    void open(async () => {
      const { id } = await api.createChannel({
        title: name,
        memberIds: idsOf(picked, 'person'),
        agentIds: idsOf(picked, 'agent'),
      })
      await engine.refreshConversations()
      return id
    })
  }

  if (step === 'name') {
    return (
      <Screen fill title={t('channel.create')} onBack={back}>
        <Naming picked={picked} title={title} onTitle={setTitle} onSubmit={create} />
        <BottomBar>
          <Button loading={busy} disabled={!name} onPress={create}>
            {t('channel.create')}
          </Button>
        </BottomBar>
      </Screen>
    )
  }
  const picking = step === 'pick'
  return (
    <Screen fill title={t(picking ? 'channel.pick' : 'chat.newDirect')} onBack={back}>
      <ContactList
        {...contacts}
        {...(picking && { picked })}
        busy={busy}
        onPress={choose}
        empty={t('chat.noResult')}
        bottom={picking ? 12 : bottom + 12}
      />
      {picking && (
        <BottomBar>
          <PickedStrip picked={picked} onRemove={choose} />
          <Button onPress={() => setStep('name')}>
            {picked.length > 0 ? `${t('common.next')} (${picked.length})` : t('common.next')}
          </Button>
        </BottomBar>
      )}
    </Screen>
  )
}
