import type { BotMood } from '@simple/brand'
import { BotProblem, type CallPhase, type CallState, clock, describeError } from '@simple/chat-core'
import { useKeepAwake } from 'expo-keep-awake'
import { useEffect, useState } from 'react'
import { BackHandler, Pressable, View } from 'react-native'
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { BotFace } from '../../ui/faces'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { Pulse, useLevels, Waves } from './call-motion'
import { useCall, useCalls } from './call-provider'
import { CallSteps } from './call-steps'

const MOODS: Record<CallPhase, BotMood> = {
  connecting: 'sleep',
  listening: 'idle',
  hearing: 'idle',
  thinking: 'working',
  approval: 'ask',
  speaking: 'typing',
}
const HANG_UP =
  'M12 8.5c-3.6 0-6.8 1-9.3 2.9-.8.6-1 1.7-.5 2.6l1.3 2.2c.4.7 1.3 1 2.1.7l2.9-1.2c.7-.3 1.1-1 1-1.7l-.2-1.5a11 11 0 0 1 5.4 0l-.2 1.5c-.1.7.3 1.4 1 1.7l2.9 1.2c.8.3 1.7 0 2.1-.7l1.3-2.2c.5-.9.3-2-.5-2.6-2.5-1.9-5.7-2.9-9.3-2.9Z'

const useStyles = makeStyles((look) => ({
  page: { position: 'absolute', inset: 0, backgroundColor: look.surface },
  top: { alignItems: 'flex-end', paddingHorizontal: 8 },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 24,
  },
  // Chừa chỗ cho vòng sóng lúc nói to nhất.
  names: { alignItems: 'center', gap: 2, marginTop: 30 },
  status: { flexDirection: 'row', gap: 8 },
  middle: { minHeight: 84, maxWidth: '100%', alignItems: 'center', justifyContent: 'center' },
  words: { minHeight: 132, width: '100%', maxWidth: 520, justifyContent: 'flex-end', gap: 8 },
  center: { textAlign: 'center' },
  foot: { flexDirection: 'row', justifyContent: 'center', gap: 28, paddingTop: 16 },
  round: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: look.secondary,
  },
  on: { backgroundColor: look.accent },
  end: { backgroundColor: look.danger },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 14,
    paddingRight: 8,
    paddingBottom: 4,
    backgroundColor: look.secondary,
  },
  who: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 },
}))

function Timer({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <Txt size={14} tone="muted" style={{ fontVariant: ['tabular-nums'] }}>
      {clock(Math.max(0, Math.floor((now - since) / 1000)))}
    </Txt>
  )
}

function Status({ call }: { call: CallState }) {
  const { t } = useLocale()
  const styles = useStyles()
  const { phase, muted, since } = call
  const quiet = muted && (phase === 'listening' || phase === 'hearing')
  return (
    <View style={styles.status}>
      <Txt size={14} tone="muted" accessibilityLiveRegion="polite">
        {t(quiet ? 'call.muted' : `call.${phase}`)}
      </Txt>
      {since !== null && <Timer since={since} />}
    </View>
  )
}

function HangUp({ small }: { small?: boolean }) {
  const { t } = useLocale()
  const look = useLook()
  const styles = useStyles()
  const calls = useCalls()
  return (
    <Press round accessibilityLabel={t('call.end')} onPress={calls.end}>
      <View style={[styles.round, styles.end, small && { width: 48, height: 40 }]}>
        <Svg width={small ? 22 : 30} height={small ? 22 : 30} viewBox="0 0 24 24">
          <Path d={HANG_UP} fill={look.surface} />
        </Svg>
      </View>
    </Press>
  )
}

function Words({ call }: { call: CallState }) {
  const { t } = useLocale()
  const styles = useStyles()
  const { phase, heard, said, problem } = call
  return (
    <View style={styles.words} accessibilityLiveRegion="polite">
      {heard !== '' && (
        <Txt size={14} tone="muted" numberOfLines={3} style={styles.center}>
          {heard}
        </Txt>
      )}
      {said !== '' && (
        <Txt size={18} weight={600} numberOfLines={5} style={styles.center}>
          {said}
        </Txt>
      )}
      {!heard && !said && phase === 'listening' && (
        <Txt size={14} tone="muted" style={styles.center}>
          {t('call.hintTap')}
        </Txt>
      )}
      {phase === 'speaking' && (
        <Txt size={13} tone="muted" style={styles.center}>
          {t('call.tapToStop')}
        </Txt>
      )}
      {phase === 'approval' && (
        <Txt size={14} style={styles.center}>
          {t('call.approvalHint')}
        </Txt>
      )}
      {Boolean(problem) && (
        <Txt size={14} tone="danger" style={styles.center}>
          {problem instanceof BotProblem && problem.message
            ? problem.message
            : describeError(t, problem)}
        </Txt>
      )}
    </View>
  )
}

function OpenCall({ call }: { call: CallState }) {
  const { t } = useLocale()
  const look = useLook()
  const styles = useStyles()
  const calls = useCalls()
  const levels = useLevels()
  const { top, bottom } = useSafeAreaInsets()
  const { conversation, topicId, phase, muted } = call
  const { agent, title } = conversation
  // Nút quay lại của máy thu nhỏ cuộc gọi chứ không gác máy.
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      calls.resize(true)
      return true
    })
    return () => back.remove()
  }, [calls])
  return (
    <Animated.View
      entering={SlideInDown.duration(240)}
      accessibilityViewIsModal
      style={[styles.page, { paddingTop: top + 4, paddingBottom: bottom + 24 }]}
    >
      <View style={styles.top}>
        <IconButton
          icon="chevronDown"
          label={t('call.shrink')}
          onPress={() => calls.resize(true)}
        />
      </View>
      <Pressable
        style={styles.body}
        disabled={phase !== 'speaking'}
        accessible={phase === 'speaking'}
        accessibilityLabel={phase === 'speaking' ? t('call.tapToStop') : undefined}
        onPress={calls.interrupt}
      >
        <Pulse phase={phase} levels={levels}>
          {agent && (
            <BotFace
              color={agent.color}
              shape={agent.shape}
              avatar={agent.avatar}
              mood={MOODS[phase]}
              size={96}
            />
          )}
        </Pulse>
        <View style={styles.names}>
          <Txt size={22} weight={700} numberOfLines={1}>
            {title}
          </Txt>
          <Status call={call} />
        </View>
        <View style={styles.middle}>
          {(phase === 'listening' || phase === 'hearing') && (
            <Waves active={phase === 'hearing'} levels={levels} />
          )}
          {phase === 'thinking' && <CallSteps conversationId={conversation.id} topicId={topicId} />}
        </View>
        <Words call={call} />
      </Pressable>
      <View style={styles.foot}>
        <Press
          round
          accessibilityLabel={t(muted ? 'call.unmute' : 'call.mute')}
          accessibilityState={{ selected: muted }}
          disabled={phase === 'connecting'}
          onPress={() => calls.mute(!muted)}
        >
          <View style={[styles.round, muted && styles.on]}>
            <Icon
              name={muted ? 'micOff' : 'mic'}
              size={26}
              color={muted ? look.onAccent : look.ink}
            />
          </View>
        </Press>
        <HangUp />
      </View>
    </Animated.View>
  )
}

/** Thanh nhỏ nằm trên cùng, để vừa gọi vừa xem tin. */
function SmallCall({ call }: { call: CallState }) {
  const { t } = useLocale()
  const styles = useStyles()
  const calls = useCalls()
  const { top } = useSafeAreaInsets()
  const { agent, title } = call.conversation
  return (
    <Animated.View entering={FadeIn.duration(160)} style={[styles.bar, { paddingTop: top + 4 }]}>
      <Press
        accessibilityLabel={t('call.grow')}
        onPress={() => calls.resize(false)}
        style={styles.who}
      >
        {agent && (
          <BotFace
            color={agent.color}
            shape={agent.shape}
            avatar={agent.avatar}
            mood={MOODS[call.phase]}
            size={34}
          />
        )}
        <View style={{ flex: 1 }}>
          <Txt weight={700} numberOfLines={1}>
            {title}
          </Txt>
          <Status call={call} />
        </View>
      </Press>
      <IconButton
        icon={call.muted ? 'micOff' : 'mic'}
        label={t(call.muted ? 'call.unmute' : 'call.mute')}
        filled={call.muted}
        onPress={() => calls.mute(!call.muted)}
      />
      <HangUp small />
    </Animated.View>
  )
}

function Awake() {
  useKeepAwake()
  return null
}

/** Cuộc gọi đang thu nhỏ, đẩy cả app xuống một chút. */
export function CallBar() {
  const call = useCall((state) => state)
  return call?.small ? <SmallCall call={call} /> : null
}

/** Cuộc gọi đang mở lớn, phủ lên mọi trang. Chuyển trang không làm ngắt. */
export function CallPanel() {
  const call = useCall((state) => state)
  if (!call) return null
  return (
    <>
      <Awake />
      {!call.small && <OpenCall call={call} />}
    </>
  )
}
