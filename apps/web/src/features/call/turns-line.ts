import { BotProblem, type CallLine, Questions } from '@simple/chat-core'
import type { Run } from '@simple/contracts'
import type { WebSetup } from './dial'
import { Ear } from './ear'
import { deviceVoice, Mouth } from './mouth'

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })

/** Gọi theo lượt: nghe ra chữ, gửi cho bot, rồi đọc từng câu bot viết. Nói chen vào thì bot ngừng đọc. */
export function openTurnsLine(setup: WebSetup, voice: string | null): CallLine {
  const { api, conversation, mic, audio, language, events } = setup
  const { id } = conversation
  const questions = new Questions(setup)
  let muted = false
  let closed = false
  /** Số câu đang chờ chép lời. */
  let hearing = 0
  /** Câu nói trước. Câu ngắn chép lời xong sớm hơn vẫn phải chờ câu trước. */
  let order: Promise<unknown> = Promise.resolve()
  let thinking = false
  let waiting = false

  const show = () => {
    if (closed) return
    if (hearing > 0) events.onPhase('thinking')
    else if (mouth.busy) events.onPhase('speaking')
    else if (waiting) events.onPhase('approval')
    else events.onPhase(thinking ? 'thinking' : 'listening')
  }
  const mouth = new Mouth(audio, (text) => api.voice.speak(id, text), {
    language,
    useDevice: voice !== null && !voice.startsWith(language) && deviceVoice(language) !== undefined,
    onBusy: (busy) => {
      ear.botTalking = busy
      show()
    },
    onError: events.onProblem,
  })

  const onRun = (run: Run) => {
    waiting = run.status === 'waiting'
    show()
  }
  const hear = async (speech: Blob) => {
    hearing += 1
    show()
    try {
      const words = toBase64(speech).then((data) => api.voice.hear(id, speech.type, data))
      const before = order
      order = words.catch(() => {})
      await before
      const { text } = await words
      if (closed) return
      if (!text) return mouth.resume()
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
    } catch (error) {
      thinking = false
      mouth.resume()
      events.onProblem(error)
    } finally {
      hearing -= 1
      show()
    }
  }
  // Đường nghe dùng `AudioContext` riêng, vì đường phát bị tạm ngừng khi người dùng chen ngang.
  const hearingAudio = new AudioContext()
  const ear = new Ear(mic, hearingAudio, {
    onStart: () => {
      mouth.pause()
      events.onPhase('hearing')
    },
    onSpeech: (speech) => void hear(speech),
  })
  show()

  return {
    level: () => (muted ? 0 : ear.level),
    mute: (on) => {
      muted = on
      ear.drop()
      mouth.resume()
      show()
    },
    close: () => {
      closed = true
      ear.close()
      void hearingAudio.close()
      questions.close()
      mouth.stop()
    },
  }
}
