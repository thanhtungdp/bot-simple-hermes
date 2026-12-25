import { type CallSetup, type Dial, MicBlocked, NoVoice } from '@simple/chat-core'
import { openMic } from './ear'
import { openLiveLine } from './live-line'
import { openTurnsLine } from './turns-line'

export interface WebSetup extends CallSetup {
  mic: MediaStream
  /** Âm thanh phát ra. Phải tạo ngay trong cú bấm gọi, nếu không iPhone sẽ chặn. */
  audio: AudioContext
}

export const canCall = () =>
  typeof RTCPeerConnection !== 'undefined' &&
  typeof MediaRecorder !== 'undefined' &&
  Boolean(navigator.mediaDevices?.getUserMedia)

/** Phải gọi ngay trong cú bấm của người dùng. Micro và loa được trả lại khi gác máy. */
export const dial: Dial = async (request, hungUp) => {
  const audio = new AudioContext()
  void audio.resume()
  hungUp.addEventListener('abort', () => void audio.close())
  const mic = await openMic().catch(() => {
    throw new MicBlocked()
  })
  const release = () => {
    for (const track of mic.getTracks()) track.stop()
  }
  if (hungUp.aborted) release()
  else hungUp.addEventListener('abort', release)

  const setup = { ...request, mic, audio }
  const { mode, voice, missing } = await setup.api.voice.status(setup.conversation.id)
  if (mode === 'none') throw new NoVoice(missing)
  if (mode === 'live') {
    try {
      return await openLiveLine(setup)
    } catch {
      // Tài khoản hết hạn mức hoặc mạng chặn WebRTC thì vẫn gọi được theo lượt.
    }
  }
  return openTurnsLine(setup, voice)
}
