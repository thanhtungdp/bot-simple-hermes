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

/**
 * Agent nối qua Connector: việc đăng nhập do Connector lo ngay trên máy, máy chủ Simple không giữ
 * mật khẩu hay khóa nào của agent.
 */
export const LOCAL_CREDENTIAL = 'local'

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

  /** Chỉ nhận chữ. Tin kèm file thì `start` từ chối. */
  textOnly?: true
  /** Chen thêm lời vào lượt đang chạy. Trả về `false` khi lượt đó vừa xong nên không chen được. */
  steer?(endpoint: AgentEndpoint, externalId: string, text: string): Promise<boolean>
  /** Hỏi mô hình một câu, không thuộc cuộc trò chuyện nào và không dùng công cụ. */
  ask?(endpoint: AgentEndpoint, question: { instructions: string; input: string }): Promise<string>
  /** Chép lời một đoạn ghi âm bằng dịch vụ nghe mà máy chủ bot đã cài. */
  transcribe?(endpoint: AgentEndpoint, audio: InputFile): Promise<string>
  voice?: AgentVoice
  screen?: AgentScreen
  profiles?: AgentProfiles
  tools?: AgentTools
  models?: AgentModels
  /** Lượt vừa xong đã dùng bao nhiêu. Trả về `null` khi máy chủ không đếm được. */
  usage?(endpoint: AgentEndpoint, externalId: string): Promise<RunUsage | null>
  skills?: {
    list(endpoint: AgentEndpoint): Promise<AgentSkill[]>
    set(endpoint: AgentEndpoint, name: string, enabled: boolean): Promise<void>
  }
}

/** Bộ công cụ của Simple mà bot gọi được qua MCP. */
export interface ToolServer {
  url: string
  /** Mã riêng của bot. Chỉ gửi tới máy chủ bot, không ghi log. */
  token: string
}

export interface AgentTools {
  /** Bot đã có bộ công cụ ở địa chỉ này hay chưa. */
  connected(endpoint: AgentEndpoint, url: string): Promise<boolean>
  /** Thêm hoặc cập nhật, thử gọi, rồi cho bot nạp ngay. Trả về số công cụ bot dùng được. */
  connect(endpoint: AgentEndpoint, server: ToolServer): Promise<number>
  disconnect(endpoint: AgentEndpoint, url: string): Promise<void>
}

/** Tạo bot mới ngay trên máy chủ và sửa lời dặn của nó. */
export interface AgentProfiles {
  /** Bot mới dùng lại mô hình, khóa và skill của bot mặc định. Trả về mã profile vừa tạo. */
  create(endpoint: AgentEndpoint, bot: NewProfile): Promise<string>
  instructions(endpoint: AgentEndpoint): Promise<string>
  setInstructions(endpoint: AgentEndpoint, text: string): Promise<void>
}

export interface AgentModels {
  /** `refresh` hỏi lại các nhà cung cấp thay vì dùng danh sách máy chủ đã nhớ. */
  list(endpoint: AgentEndpoint, refresh: boolean): Promise<ModelChoices>
  /** Trả về lời cảnh báo, và chưa đổi gì, khi mô hình cần người dùng xác nhận, ví dụ vì giá cao. */
  set(
    endpoint: AgentEndpoint,
    choice: { provider: string; model: string; confirmed: boolean },
  ): Promise<string | null>
}

export interface ModelChoices {
  provider: string | null
  model: string | null
  providers: { id: string; name: string; models: string[] }[]
}

export interface RunUsage {
  model: string | null
  /** Gồm cả phần đọc lại từ bộ nhớ đệm. */
  inputTokens: number
  cachedTokens: number
  outputTokens: number
  /** Do máy chủ bot ước tính. Trống khi không biết giá. */
  costUsd: number | null
}

export interface NewProfile {
  name: string
  /** Một câu cho biết bot lo việc gì. */
  description: string
  /** Lời dặn cách làm việc. Bỏ trống thì giữ lời dặn của bot mặc định. */
  instructions: string
}

/** Gọi thoại. Khóa của dịch vụ giọng nói luôn nằm lại trên máy chủ bot. */
export interface AgentVoice {
  status(endpoint: AgentEndpoint): Promise<VoiceStatus>
  /** Còn thiếu gì để gọi thoại. Chậm hơn `status` vì phải hỏi từng dịch vụ. */
  check(endpoint: AgentEndpoint): Promise<VoiceCheck>
  /** Bù phần còn thiếu bằng dịch vụ miễn phí và đổi sang ngôn ngữ này. Dịch vụ đang chạy tốt thì giữ. */
  setUp(endpoint: AgentEndpoint, language: VoiceLanguage): Promise<void>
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
  /** Đủ dịch vụ nghe và đọc để gọi theo lượt. */
  turns: boolean
  /** Tên dịch vụ đọc thành tiếng. */
  provider: string | null
  /** Giọng đang dùng. Trống khi dịch vụ không đặt tên giọng theo ngôn ngữ. */
  voice: string | null
}

export type VoiceLanguage = 'vi' | 'en'

/** `account`: thiếu khóa hoặc đăng nhập. `install`: thiếu phần mềm trên máy chủ bot. */
export type VoiceReadiness = 'ready' | 'off' | 'account' | 'install'

export interface VoiceCheck extends Omit<VoiceStatus, 'turns'> {
  hearing: VoiceReadiness
  speaking: VoiceReadiness
  /** Dịch vụ nghe đang chọn, ví dụ `Local Whisper`. */
  hearingService: string | null
  /** Trống là tự đoán ngôn ngữ. */
  hearingLanguage: string | null
  /** Cỡ mô hình khi máy chủ bot tự chép lời. */
  localModel: string | null
  install: { state: 'idle' | 'running' | 'failed'; line: string | null }
}

export interface LiveCall {
  sdp: string
  dialect: 'standard' | 'frameless'
  /** Mã phải báo lại khi gác máy, nếu có. */
  releaseId: string | null
}

/** Màn hình máy tính riêng của bot, để người xem trực tiếp và cầm chuột thay bot khi cần. */
export interface AgentScreen {
  status(endpoint: AgentEndpoint): Promise<ScreenStatus>
  start(endpoint: AgentEndpoint): Promise<void>
  /** Tắt kể cả khi có người đang điều khiển. */
  stop(endpoint: AgentEndpoint): Promise<void>
  setAutoStart(endpoint: AgentEndpoint, enabled: boolean): Promise<void>
  open(endpoint: AgentEndpoint, events: ScreenEvents): Promise<ScreenView>
  /** Cài phần còn thiếu trên máy chủ bot. Xong lời hứa là đã bắt đầu, kết quả báo qua `events`. */
  install(endpoint: AgentEndpoint, events: ScreenInstallEvents): Promise<void>
}

/**
 * `needsRoot`: máy chủ bot không có quyền quản trị, thường là Hermes chạy bằng Docker.
 * `needsPassword`: có `sudo` nhưng đòi mật khẩu. Simple không hỏi mật khẩu máy chủ.
 */
export type ScreenInstallResult = 'done' | 'needsRoot' | 'needsPassword' | 'failed' | 'lost'

export interface ScreenInstallEvents {
  onLine: (line: string) => void
  onDone: (result: ScreenInstallResult) => void
}

/**
 * Còn thiếu màn hình thì làm cách nào. `install`: cài từ xa được. `sandbox`: bot chạy trong hộp cát,
 * phải đổi image. `manual`: không có trình cài gói quen thuộc. `unsupported`: không phải Linux.
 */
export type ScreenSetup = 'install' | 'sandbox' | 'manual' | 'unsupported'

export interface ScreenStatus {
  installed: boolean
  running: boolean
  /** Lý do chưa bật được lúc này, ví dụ máy thiếu bộ nhớ. */
  blocker: string | null
  /** Trống khi đã cài. */
  setup: ScreenSetup | null
  /** Lệnh cài phần còn thiếu, chạy bằng quyền root trên máy chủ bot. */
  installCommand: string | null
  /** Bot tự bật màn hình khi cần. */
  autoStart: boolean
  /** Các bot có cùng mã này dùng chung một màn hình. */
  key: string
}

export type ScreenHolder = 'bot' | 'me' | 'other'

export interface ScreenEvents {
  /** Dữ liệu hình ảnh theo chuẩn RFB, chuyển nguyên cho phần hiển thị. */
  onData: (data: Uint8Array) => void
  onHolder: (holder: ScreenHolder) => void
  onClose: () => void
}

export interface ScreenView {
  holder: ScreenHolder
  key: string
  take(): Promise<void>
  /** Trả lại cho bot, kể cả khi người đang cầm là người khác. */
  handBack(): Promise<void>
  send(data: Uint8Array): void
  /** `lost` là mất mạng giữa chừng: giữ nguyên quyền để bot không chen vào lúc người đang đăng nhập dở. */
  close(lost: boolean): void
}

export interface AgentSkill {
  name: string
  description: string
  category: string | null
  enabled: boolean
}

/** `offline`: máy chạy agent đang tắt, việc nên chờ thay vì báo lỗi. */
export type AgentErrorCode =
  'unauthorized' | 'busy' | 'unreachable' | 'offline' | 'gone' | 'rejected'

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
