import type { Readable } from 'node:stream'

/** Khuôn chung mà mọi loại máy chủ bot phải theo. Phần còn lại của Simple chỉ biết tới khuôn này. */

export interface AgentEndpoint {
  baseUrl: string
  /** Bỏ trống thì dùng bot mặc định của máy chủ. */
  profile: string | null
  /** Thứ adapter trả về lúc đăng nhập. Phần còn lại của Simple chỉ cất giữ, không đọc bên trong. */
  credential: string
  /** Máy chủ gia hạn phiên thì adapter đưa bản mới để lưu lại. */
  saveCredential: (credential: string) => Promise<void>
}

export type AgentLogin =
  { method: 'password'; username: string; password: string } | { method: 'key'; key: string }

export interface ServerInfo {
  /** Các bot có sẵn trên máy chủ. `id` rỗng là bot mặc định. */
  profiles: { id: string | null; name: string; model: string | null }[]
}

export interface InputFile {
  name: string
  mime: string
  size: number
  read: () => Promise<Buffer>
}

/** File bot tạo ra trên máy chủ của nó. `size` trống khi máy chủ không báo trước. */
export interface OutputFile {
  name: string
  mime: string
  size: number | undefined
  body: Readable
}

export interface StartRun {
  /** Gửi lại cùng mã thì máy chủ trả về đúng lượt chạy cũ. */
  idempotencyKey: string
  sessionId: string
  /** `externalId` của lượt trước trong cùng cuộc trò chuyện, để bot nói tiếp mạch cũ. */
  previous: string | null
  memoryScope: string
  input: string
  files: InputFile[]
  instructions?: string
}

export interface AgentPrompt {
  externalId: string
  kind: 'approval' | 'question'
  title: string
  detail: string | null
  choices: string[]
  /** Dữ liệu riêng của adapter, được trao lại nguyên vẹn khi trả lời. */
  context: unknown
}

export type RunOutcome =
  /** `files` là địa chỉ các file bot muốn gửi, dùng để gọi `readFile`. */
  | { status: 'completed'; text: string; files: string[] }
  | { status: 'failed'; error: string }
  | { status: 'stopped' }

export type AgentEvent =
  | { type: 'text'; delta: string }
  | { type: 'step'; externalId: string; status: 'running'; label: string; detail: string | null }
  | { type: 'step'; externalId: string; status: 'done' | 'failed' }
  | { type: 'prompt'; prompt: AgentPrompt }
  | { type: 'finished'; outcome: RunOutcome }

export interface AgentAdapter {
  /** Đổi thông tin đăng nhập lấy thứ dùng lâu dài. Mật khẩu không được giữ lại. */
  login(baseUrl: string, login: AgentLogin): Promise<string>
  check(endpoint: AgentEndpoint): Promise<ServerInfo>
  start(endpoint: AgentEndpoint, run: StartRun): Promise<{ externalId: string }>
  /** Phát lại từ đầu lượt chạy, nên Worker khởi động lại vẫn nối tiếp được. */
  events(
    endpoint: AgentEndpoint,
    externalId: string,
    signal: AbortSignal,
  ): AsyncIterable<AgentEvent>
  readFile(endpoint: AgentEndpoint, externalId: string, file: string): Promise<OutputFile>
  stop(endpoint: AgentEndpoint, externalId: string): Promise<void>
  respond(
    endpoint: AgentEndpoint,
    externalId: string,
    prompt: Pick<AgentPrompt, 'kind' | 'externalId' | 'context'>,
    answer: string,
  ): Promise<void>

  /** Các phần dưới tùy máy chủ có hỗ trợ hay không. */

  /** Chen thêm lời vào lượt đang chạy. Trả về `false` khi lượt đó vừa xong nên không chen được. */
  steer?(endpoint: AgentEndpoint, externalId: string, text: string): Promise<boolean>
  /** Hỏi mô hình một câu, không thuộc cuộc trò chuyện nào và không dùng công cụ. */
  ask?(endpoint: AgentEndpoint, question: { instructions: string; input: string }): Promise<string>
  /** Chép lời một đoạn ghi âm bằng dịch vụ nghe mà máy chủ bot đã cài. */
  transcribe?(endpoint: AgentEndpoint, audio: InputFile): Promise<string>
  voice?: AgentVoice
  skills?: {
    list(endpoint: AgentEndpoint): Promise<AgentSkill[]>
    set(endpoint: AgentEndpoint, name: string, enabled: boolean): Promise<void>
  }
}

/** Gọi thoại. Khóa của dịch vụ giọng nói luôn nằm lại trên máy chủ bot. */
export interface AgentVoice {
  status(endpoint: AgentEndpoint): Promise<VoiceStatus>
  speak(endpoint: AgentEndpoint, text: string): Promise<{ mime: string; data: Buffer }>
  setVoice(endpoint: AgentEndpoint, voice: string): Promise<void>
  /** Mở cuộc gọi liền mạch: âm thanh đi thẳng giữa trình duyệt và dịch vụ giọng nói. */
  open(
    endpoint: AgentEndpoint,
    call: { sdp: string; history: { mine: boolean; text: string }[] },
  ): Promise<LiveCall>
  release(endpoint: AgentEndpoint, releaseId: string): Promise<void>
}

export interface VoiceStatus {
  /** Máy chủ có tài khoản gọi liền mạch hay không. */
  live: boolean
  /** Tên dịch vụ đọc thành tiếng. */
  provider: string | null
  /** Giọng đang dùng. Trống khi dịch vụ không đặt tên giọng theo ngôn ngữ. */
  voice: string | null
}

export interface LiveCall {
  sdp: string
  dialect: 'standard' | 'frameless'
  /** Mã phải báo lại khi gác máy, nếu có. */
  releaseId: string | null
}

export interface AgentSkill {
  name: string
  description: string
  category: string | null
  enabled: boolean
}

export type AgentErrorCode = 'unauthorized' | 'busy' | 'unreachable' | 'gone' | 'rejected'

export class AgentError extends Error {
  constructor(
    readonly code: AgentErrorCode,
    message: string,
    readonly retryAfterMs?: number,
  ) {
    super(message)
    this.name = 'AgentError'
  }
}
