import {
  BotProblem,
  type CallLine,
  type CallSetup,
  type Dial,
  MicBlocked,
  NoVoice,
  Questions,
} from '@simple/chat-core'
import type { Run } from '@simple/contracts'
import { setAudioModeAsync } from 'expo-audio'
import { File, Paths } from 'expo-file-system'
import { AppState } from 'react-native'
import { mayRecord } from '../voice/recording-bar'
import { Ear } from './ear'
import { Mouth } from './mouth'

const audioMode = (allowsRecording: boolean) =>
  setAudioModeAsync({
    allowsRecording,
    playsInSilentMode: true,
    interruptionMode: 'doNotMix',
  })

/** Nhờ phần native đổi sang base64, câu dài cũng không làm khựng màn hình. */
async function toBase64(bytes: Uint8Array) {
  const file = new File(Paths.cache, `call-${crypto.randomUUID()}.wav`)
  try {
    await file.write(bytes)
    return await file.base64()
  } finally {
    if (file.exists) file.delete()
  }
}

/** Gọi theo lượt: nghe ra chữ, gửi cho bot, rồi đọc từng câu bot viết. Chạm màn hình để cắt lời bot. */
async function openLine(setup: CallSetup): Promise<CallLine> {
  const { api, conversation, events } = setup
  const { id } = conversation
  const questions = new Questions(setup)
  let muted = false
  let closed = false
  /** Số câu đang chờ chép lời. */
  let hearing = 0
  let order: Promise<unknown> = Promise.resolve()
  /** Phần đầu của một câu dài được gửi thành nhiều đoạn. */
  let begun = ''
  let thinking = false
  let waiting = false

  const show = () => {
    if (closed) return
    if (mouth.busy) events.onPhase('speaking')
    else if (hearing > 0) events.onPhase('thinking')
    else if (waiting) events.onPhase('approval')
    else events.onPhase(thinking ? 'thinking' : 'listening')
  }
  const listen = async () => {
    if (closed || muted || mouth.busy) return
    await audioMode(true)
    if (closed || muted || mouth.busy) return
    await ear.open()
  }
  const mouth = new Mouth((text) => api.voice.speak(id, text), {
    onBusy: async (busy) => {
      show()
      if (busy) {
        ear.close()
        await audioMode(false)
      } else await listen().catch(events.onProblem)
    },
    onError: events.onProblem,
  })

  const onRun = (run: Run) => {
    waiting = run.status === 'waiting'
    show()
  }
  const ask = async (text: string) => {
    mouth.stop()
    events.onHeard(text)
    thinking = true
    await questions.ask(text, {
      onRun,
      onSentence: (sentence) => mouth.say(sentence, () => events.onSaid(sentence)),
      onEnd: ({ error }) => {
        thinking = false
        waiting = false
        if (error) events.onProblem(new BotProblem(error))
        show()
      },
    })
    if (closed) questions.close()
  }
  const hear = async (wav: Uint8Array, more: boolean) => {
    hearing += 1
    show()
    try {
      const words = toBase64(wav).then((data) => api.voice.hear(id, 'audio/wav', data))
      const before = order
      order = words.catch(() => {})
      await before
      const { text } = await words
      if (closed) return
      begun = `${begun} ${text}`.trim()
      if (more || !begun) return
      const all = begun
      begun = ''
      await ask(all)
    } catch (error) {
      thinking = false
      begun = ''
      if (!closed) events.onProblem(error)
    } finally {
      hearing -= 1
      show()
    }
  }
  const ear = new Ear({
    onStart: () => events.onPhase('hearing'),
    onSpeech: (wav, more) => void hear(wav, more),
  })
  const again = () => {
    ear.close()
    void listen().catch(events.onProblem)
  }
  // Máy ngắt micro khi chuyển sang app khác, nên quay lại thì mở lại.
  const app = AppState.addEventListener('change', (state) => state === 'active' && again())
  const close = () => {
    closed = true
    app.remove()
    ear.close()
    questions.close()
    mouth.stop()
    void audioMode(false)
  }
  try {
    await listen()
  } catch (error) {
    close()
    throw error
  }
  show()

  return {
    level: () => (muted ? 0 : ear.level),
    mute: (on) => {
      muted = on
      again()
      show()
    },
    interrupt: () => mouth.stop(),
    close,
  }
}

export const dial: Dial = async (setup) => {
  if (!(await mayRecord())) throw new MicBlocked()
  const { mode, missing } = await setup.api.voice.status(setup.conversation.id)
  if (mode === 'none') throw new NoVoice(missing)
  return openLine(setup)
}
