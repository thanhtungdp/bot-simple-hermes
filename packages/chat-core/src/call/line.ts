import type { Conversation, Run, VoiceStatus } from '@simple/contracts'
import type { Api } from '../api'
import type { ChatEngine } from '../engine'
import { followReply, type ReplyEvents } from './follow-reply'

export type CallPhase =
  | 'connecting'
  | 'listening'
  /** Người dùng đang nói. */
  | 'hearing'
  | 'thinking'
  | 'approval'
  | 'speaking'

/** Lỗi do bot hoặc dịch vụ giọng nói báo, hiện nguyên lời. */
export class BotProblem extends Error {}

/** Những gì một cuộc gọi báo ra màn hình. */
export interface CallEvents {
  onPhase: (phase: CallPhase) => void
  onHeard: (text: string) => void
  onSaid: (text: string) => void
  onProblem: (error: unknown) => void
  /** Đầu bên kia đã ngắt. */
  onDropped: () => void
}

/** Một cuộc gọi đang mở, theo cách nào thì màn hình cũng dùng như nhau. */
export interface CallLine {
  /** Độ lớn tiếng nói của người dùng, từ 0 tới 1. */
  level: () => number
  mute: (muted: boolean) => void
  /** Cắt lời bot. Thiết bị không nghe được lúc bot đang nói thì mới cần. */
  interrupt?: () => void
  close: () => void
}

export interface CallSetup {
  api: Api
  engine: ChatEngine
  conversation: Conversation
  topicId: string | null
  language: string
  events: CallEvents
}

/** Chưa được phép dùng micro. */
export class MicBlocked extends Error {}
/** Máy chủ bot này không có giọng nói. */
export class NoVoice extends Error {
  constructor(readonly missing: VoiceStatus['missing']) {
    super('Bot chưa có giọng nói')
  }
}

/** Mỗi câu hỏi trong cuộc gọi là một tin nhắn thường, nên quyền, duyệt lệnh và lịch sử vẫn như cũ. */
export class Questions {
  private current: { run?: Run; stop: () => void } | undefined

  constructor(
    private readonly setup: Pick<CallSetup, 'api' | 'engine' | 'conversation' | 'topicId'>,
  ) {}

  async ask(text: string, events: ReplyEvents) {
    const { api, engine, conversation, topicId } = this.setup
    this.drop()
    const message = await api.sendMessage(conversation.id, {
      text,
      clientId: crypto.randomUUID(),
      fileIds: [],
      threadId: null,
      topicId,
      replyToId: null,
      spoken: true,
    })
    engine.receiveMessage(message)
    const current: NonNullable<typeof this.current> = { stop: () => {} }
    this.current = current
    current.stop = followReply(engine.store, message, {
      ...events,
      onRun: (run) => {
        current.run = run
        events.onRun(run)
      },
      onEnd: (run) => {
        delete current.run
        events.onEnd(run)
      },
    })
  }

  /** Người dùng đã nói sang chuyện khác thì bot thôi làm việc cũ, trừ khi đang chờ duyệt. */
  private drop() {
    const { run, stop } = this.current ?? {}
    stop?.()
    this.current = undefined
    if (run?.status === 'queued' || run?.status === 'running') {
      this.setup.api.stopRun(run.id).catch(() => {})
    }
  }

  /** Gác máy thì bot vẫn làm nốt, câu trả lời nằm trong cuộc trò chuyện. */
  close() {
    this.current?.stop()
  }
}
