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

export interface StartRun {
  /** Gửi lại cùng mã thì máy chủ trả về đúng lượt chạy cũ. */
  idempotencyKey: string
  sessionId: string
  memoryScope: string
  input: string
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
  | { status: 'completed'; text: string }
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
  stop(endpoint: AgentEndpoint, externalId: string): Promise<void>
  respond(
    endpoint: AgentEndpoint,
    externalId: string,
    prompt: Pick<AgentPrompt, 'kind' | 'externalId' | 'context'>,
    answer: string,
  ): Promise<void>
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
