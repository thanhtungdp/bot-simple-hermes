import { clock, type FileSource } from '@simple/chat-core'
import { MAX_VOICE_SECONDS } from '@simple/contracts/limits'
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio'
import { File } from 'expo-file-system'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { Txt } from '../../ui/text'
import { toast } from '../../ui/toast'
import { pause } from './playback'

const OPTIONS = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 48_000 }

export interface Voice {
  file: FileSource
  name: string
  duration: number
}

const useStyles = makeStyles((look) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 4,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: look.accent,
    backgroundColor: look.surface,
  },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: look.danger },
}))

/** Thay cho ô nhập trong lúc đang thu. Hiện lên là bắt đầu thu, đóng lại là bỏ bản thu. */
export function RecordingBar(props: { onCancel: () => void; onSend: (voice: Voice) => void }) {
  const { t } = useLocale()
  const styles = useStyles()
  const recorder = useAudioRecorder(OPTIONS)
  const [seconds, setSeconds] = useState(0)
  const started = useRef(0)
  const [sending, setSending] = useState(false)
  const full = seconds >= MAX_VOICE_SECONDS
  const pulse = useSharedValue(1)
  const blink = useAnimatedStyle(() => ({ opacity: pulse.value }))

  // biome-ignore lint/correctness/useExhaustiveDependencies: thu đúng một lần khi hiện lên
  useEffect(() => {
    let gone = false
    pulse.value = withRepeat(withTiming(0.25, { duration: 700 }), -1, true)
    const start = async () => {
      pause()
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
      await recorder.prepareToRecordAsync()
      if (gone) return
      recorder.record()
      started.current = Date.now()
    }
    start().catch(() => {
      toast(t('voice.allow'))
      props.onCancel()
    })
    const timer = setInterval(() => {
      if (started.current) setSeconds(Math.floor((Date.now() - started.current) / 1000))
    }, 250)
    return () => {
      gone = true
      clearInterval(timer)
      void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true })
    }
  }, [])
  useEffect(() => {
    if (full) recorder.pause()
  }, [full, recorder])

  const send = async () => {
    if (sending || !started.current) return
    setSending(true)
    try {
      await recorder.stop()
      const { uri } = recorder
      const size = uri ? (new File(uri).size ?? 0) : 0
      if (!uri || size === 0) return props.onCancel()
      const duration = Math.min(MAX_VOICE_SECONDS, Math.max(1, seconds))
      props.onSend({ file: { uri, type: 'audio/mp4', size }, name: 'voice.m4a', duration })
    } catch {
      props.onCancel()
    }
  }
  return (
    <View style={styles.bar}>
      <IconButton icon="close" label={t('voice.cancel')} onPress={props.onCancel} />
      <Animated.View style={[styles.dot, !full && blink]} />
      <Txt weight={600} numberOfLines={1} style={{ flex: 1 }}>
        {full ? t('voice.full', { count: MAX_VOICE_SECONDS / 60 }) : t('voice.recording')}
      </Txt>
      <Txt style={{ fontVariant: ['tabular-nums'] }}>{clock(seconds)}</Txt>
      <IconButton filled icon="send" label={t('chat.send')} disabled={sending} onPress={send} />
    </View>
  )
}

export const mayRecord = async () => (await requestRecordingPermissionsAsync()).granted
