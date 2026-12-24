import type { Conversation, VoiceStatus } from '@simple/contracts'
import { createStore } from 'zustand/vanilla'
import type { Api } from '../../lib/api'
import type { ChatEngine } from '../../store/engine'
import type { CallLine, CallPhase, CallSetup } from './call-line'
import { openMic } from './ear'
import { openLiveLine } from './live-line'
import { openTurnsLine } from './turns-line'

export interface CallState {
  conversation: Conversation
  topicId: string | null
  phase: CallPhase
  /** Lúc nối máy xong. */
  since: number | null
  /** Câu gần nhất của mỗi bên, để đọc theo. */
  heard: string
  said: string
  problem: unknown
  muted: boolean
  /** Thu nhỏ để xem cuộc trò chuyện trong lúc gọi. */
  small: boolean
}

/** Trình duyệt chưa cho dùng micro. */
export class MicBlocked extends Error {}
/** Máy chủ bot này không có giọng nói. */
export class NoVoice extends Error {
  constructor(readonly missing: VoiceStatus['missing']) {
    super('Bot chưa có giọng nói')
  }
}

export const canCall = () =>
  typeof RTCPeerConnection !== 'undefined' &&
  typeof MediaRecorder !== 'undefined' &&
  Boolean(navigator.mediaDevices?.getUserMedia)

/** Mỗi lúc chỉ có một cuộc gọi. Chuyển sang nhóm khác thì cuộc gọi vẫn tiếp tục. */
export class Calls {
  readonly store = createStore<{ call: CallState | null }>(() => ({ call: null }))
  private line: CallLine | undefined
  private free: (() => void) | undefined
  private attempt = 0

  constructor(
    private readonly api: Api,
    private readonly engine: ChatEngine,
  ) {}

  level = () => this.line?.level() ?? 0

  /** Phải gọi ngay trong cú bấm của người dùng. Ném lỗi khi không gọi được. */
  async start(
    { conversation, topicId }: Pick<CallState, 'conversation' | 'topicId'>,
    language: string,
  ) {
    if (this.store.getState().call) return
    const attempt = ++this.attempt
    const audio = new AudioContext()
    void audio.resume()
    this.free = () => void audio.close()
    this.store.setState({
      call: {
        conversation,
        topicId,
        phase: 'connecting',
        since: null,
        heard: '',
        said: '',
        problem: null,
        muted: false,
        small: false,
      },
    })
    try {
      const mic = await openMic().catch(() => {
        throw new MicBlocked()
      })
      const release = () => {
        for (const track of mic.getTracks()) track.stop()
        void audio.close()
      }
      if (attempt !== this.attempt) return release()
      this.free = release
      const line = await this.open({
        conversation,
        topicId,
        language,
        mic,
        audio,
        ...this.shared(attempt),
      })
      if (attempt !== this.attempt) return line.close()
      this.line = line
      this.patch({ since: Date.now() })
    } catch (error) {
      if (attempt !== this.attempt) return
      this.end()
      throw error
    }
  }

  mute = (muted: boolean) => {
    this.line?.mute(muted)
    this.patch({ muted })
  }

  resize = (small: boolean) => this.patch({ small })

  end = () => {
    this.attempt += 1
    this.line?.close()
    this.free?.()
    this.line = undefined
    this.free = undefined
    this.store.setState({ call: null })
  }

  private async open(setup: CallSetup) {
    const { mode, voice, missing } = await this.api.voice.status(setup.conversation.id)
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

  private shared(attempt: number) {
    const patch = (change: Partial<CallState>) => {
      if (attempt === this.attempt) this.patch(change)
    }
    return {
      api: this.api,
      engine: this.engine,
      events: {
        onPhase: (phase: CallPhase) => patch({ phase }),
        onHeard: (heard: string) => patch({ heard, said: '', problem: null }),
        onSaid: (said: string) => patch({ said }),
        onProblem: (problem: unknown) => patch({ problem }),
        onDropped: () => {
          if (attempt === this.attempt) this.end()
        },
      },
    }
  }

  private patch(change: Partial<CallState>) {
    this.store.setState(({ call }) => ({ call: call && { ...call, ...change } }))
  }
}
