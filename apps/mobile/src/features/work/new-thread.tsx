import {
  api,
  carryDraft,
  describeError,
  type LocalFile,
  newThreadPlace,
  startThread,
  type WorkBot,
} from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { KeyboardAvoidingView, KeyboardStickyView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAct } from '../../lib/act'
import { useGo } from '../../lib/go'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { usePanes } from '../../state/panes'
import { makeStyles, Paper } from '../../state/theme'
import { BotFace } from '../../ui/faces'
import { useFloatHeight } from '../../ui/float'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { toast } from '../../ui/toast'
import { ChatWall } from '../../ui/wall'
import { Composer } from '../chat/composer'
import { Header } from '../chat/header'
import { useBots } from './use-work'

const useStyles = makeStyles((look) => ({
  fill: { flex: 1 },
  over: { position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'box-none' },
  bottom: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', pointerEvents: 'box-none' },
  middle: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    paddingHorizontal: 18,
  },
  ask: { textAlign: 'center', maxWidth: 360 },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    maxWidth: 520,
  },
  chip: { borderRadius: 23, maxWidth: '100%' },
  inside: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 8,
    paddingRight: 16,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: look.line,
    backgroundColor: look.surface,
  },
  picked: { borderColor: look.accent },
  name: { flexShrink: 1 },
}))

function BotChip({ bot, picked, onPick }: { bot: WorkBot; picked: boolean; onPick: () => void }) {
  const styles = useStyles()
  const { color, shape, avatar, name } = bot.agent
  return (
    <Press accessibilityState={{ selected: picked }} onPress={onPick} style={styles.chip}>
      <View style={[styles.inside, picked && styles.picked]}>
        <BotFace color={color} shape={shape} avatar={avatar} size={28} />
        <Txt
          size={14.5}
          weight={600}
          tone={picked ? 'accent' : 'ink'}
          numberOfLines={1}
          style={styles.name}
        >
          {name}
        </Txt>
      </View>
    </Press>
  )
}

export function NewThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const conversation = useChat((state) => state.conversations.find((item) => item.id === id))
  const ready = useChat((state) => state.ready)
  useEffect(() => {
    if (ready && !conversation) router.dismissTo('/')
  }, [ready, conversation])
  return (
    conversation && (
      <Paper>
        <NewThread conversation={conversation} />
      </Paper>
    )
  )
}

/** Soạn việc mới. Gửi câu đầu tiên thì mới thật sự mở thread, tên lấy từ chính câu đó. */
function NewThread({ conversation }: { conversation: Conversation }) {
  const { t } = useLocale()
  const engine = useEngine()
  const act = useAct()
  const go = useGo()
  const styles = useStyles()
  const { wide } = usePanes()
  const { bottom } = useSafeAreaInsets()
  const head = useFloatHeight()
  const [height, setHeight] = useState(66 + bottom)
  const [busy, setBusy] = useState(false)
  const bots = useBots()
  const { id, agent, title } = conversation
  const place = useMemo(() => newThreadPlace(id), [id])

  const start = async (text: string, files: LocalFile[]) => {
    setBusy(true)
    try {
      const first = { text, files, untitled: t('work.newThread') }
      go.started(id, await startThread(engine, api, id, first))
    } catch (error) {
      // Chữ và file vẫn nằm trong ô nhập để gửi lại.
      toast(describeError(t, error))
      setBusy(false)
    }
  }
  const pick = (bot: WorkBot) =>
    act(async () => {
      if (busy || bot.agent.id === agent?.id) return
      const next = bot.conversation?.id ?? (await engine.openAgent(bot.agent.id))
      carryDraft(engine, id, next)
      router.setParams({ id: next })
    })
  return (
    <ChatWall>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.middle, { paddingTop: head, paddingBottom: height + 8 }]}
        >
          {agent && (
            <BotFace color={agent.color} shape={agent.shape} avatar={agent.avatar} size={72} />
          )}
          <Txt size={21} weight={700} style={styles.ask}>
            {t('work.ask', { name: title })}
          </Txt>
          {bots.length > 1 && (
            <View style={styles.chips} accessibilityLabel={t('work.pickBot')}>
              {bots.map((bot) => (
                <BotChip
                  key={bot.agent.id}
                  bot={bot}
                  picked={bot.agent.id === agent?.id}
                  onPick={() => void pick(bot)}
                />
              ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      <KeyboardStickyView offset={{ closed: 0, opened: bottom }} style={styles.bottom}>
        <Composer
          key={id}
          conversation={conversation}
          place={place}
          bottom={bottom}
          busy={busy}
          onStart={(text, files) => void start(text, files)}
          onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}
        />
      </KeyboardStickyView>
      <View style={styles.over}>
        <Header title={t('work.newThread')} detail={title} activity={null} showBack={!wide} />
      </View>
    </ChatWall>
  )
}
