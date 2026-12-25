import type { Conversation } from '@simple/contracts'
import { createStore } from 'zustand/vanilla'
import type { Api } from '../api'
import type { ChatEngine } from '../engine'
import type { CallLine, CallPhase, CallSetup } from './line'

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

/** Nối máy theo cách của từng thiết bị. Tín hiệu báo khi người dùng gác máy, kể cả lúc chưa nối xong. */
export type Dial = (setup: CallSetup, hungUp: AbortSignal) => Promise<CallLine>

/** Mỗi lúc chỉ có một cuộc gọi. Chuyển sang nhóm khác thì cuộc gọi vẫn tiếp tục. */
export class Calls {
  readonly store = createStore<{ call: CallState | null }>(() => ({ call: null }))
  private line: CallLine | undefined
  private current: AbortController | undefined

  constructor(
    private readonly api: Api,
    private readonly engine: ChatEngine,
    private readonly dial: Dial,
  ) {}

  level = () => this.line?.level() ?? 0

  /** Phải gọi ngay trong cú bấm của người dùng. Ném lỗi khi không gọi được. */
  async start(
    { conversation, topicId }: Pick<CallState, 'conversation' | 'topicId'>,
    language: string,
  ) {
    if (this.store.getState().call) return
    const current = new AbortController()
    this.current = current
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
      const setup = { conversation, topicId, language, ...this.shared(current.signal) }
      const line = await this.dial(setup, current.signal)
      if (current.signal.aborted) return line.close()
      this.line = line
      this.patch({ since: Date.now() })
    } catch (error) {
      if (current.signal.aborted) return
      this.end()
      throw error
    }
  }

  mute = (muted: boolean) => {
    this.line?.mute(muted)
    this.patch({ muted })
  }

  interrupt = () => this.line?.interrupt?.()

  resize = (small: boolean) => this.patch({ small })

  end = () => {
    this.line?.close()
    this.line = undefined
    this.current?.abort()
    this.current = undefined
    this.store.setState({ call: null })
  }

  private shared(hungUp: AbortSignal) {
    const patch = (change: Partial<CallState>) => {
      if (!hungUp.aborted) this.patch(change)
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
          if (!hungUp.aborted) this.end()
        },
      },
    }
  }

  private patch(change: Partial<CallState>) {
    this.store.setState(({ call }) => ({ call: call && { ...call, ...change } }))
  }
}
