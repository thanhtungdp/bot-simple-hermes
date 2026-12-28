import type {
  Access,
  Account,
  Agent,
  AgentProfile,
  AgentServer,
  AgentSkill,
  ApiKey,
  AuditEntry,
  Backup,
  BoardItem,
  BotChat,
  BotDraft,
  BotToken,
  ChannelLook,
  Colleague,
  Conversation,
  Emoji,
  ErrorCode,
  ErrorResponse,
  FileInfo,
  GrantableRole,
  Invite,
  LiveCall,
  Machine,
  MachineInvite,
  MailSettings,
  Me,
  Message,
  NewBoardItem,
  Organization,
  PendingApproval,
  PendingReview,
  Permission,
  PermissionGroup,
  Person,
  Profile,
  Reaction,
  Run,
  ScreenInstall,
  ScreenStatus,
  SharedFile,
  SharedFilter,
  SharedLink,
  SignIn,
  SignInProvider,
  System,
  SystemSettings,
  Topic,
  VoiceCheck,
  VoiceStatus,
} from '@simple/contracts'
import { type FileSource, NetworkError, transport } from './transport'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | 'unknown',
    message: string,
    readonly traceId?: string,
    readonly issues: { path: string; message: string }[] = [],
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'
type List<T> = { items: T[] }
export interface PageRange {
  afterSeq?: number
  beforeSeq?: number
  topicId?: string
  threadId?: string
  limit: number
}
const roomPath = (id: string | undefined) => (id ? `/v1/conversations/${id}` : '/v1')
type SharedRange = SharedFilter & { before?: string; limit: number }

/** Khi xem thử như người khác thì chỉ được đọc. Lời nhắn này hiện khi bấm vào việc sẽ thay đổi dữ liệu. */
let readOnly: string | null = null
export const setReadOnly = (message: string | null) => {
  readOnly = message
}

/** Đọc bảng dữ liệu và trang tổng quan cũng dùng POST, vì bộ lọc dài không đặt vừa trên đường dẫn. */
const READS =
  /^\/v1\/(tables\/[^/]+\/(query|summary)|widgets\/[^/]+\/data|bases\/[^/]+\/widgets\/preview)$/

export async function request<T>(
  method: Method,
  path: string,
  body?: unknown,
  timeoutMs = 30_000,
  headers?: Record<string, string>,
): Promise<T> {
  if (readOnly && method !== 'GET' && !READS.test(path))
    throw new ApiError(403, 'forbidden', readOnly)
  let response: Response
  try {
    const json = body === undefined ? undefined : { 'content-type': 'application/json' }
    response = await transport.send(transport.origin + path, {
      method,
      headers: { ...transport.headers(), ...json, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch {
    throw new NetworkError('network')
  }
  return readReply(response.status, await response.json().catch(() => undefined)) as T
}

function readReply(status: number, data: unknown): unknown {
  if ([502, 503, 504].includes(status)) throw new NetworkError('network')
  if (status >= 200 && status < 300) return data
  const error = (data as ErrorResponse | undefined)?.error
  throw new ApiError(
    status,
    error?.code ?? 'unknown',
    error?.message ?? '',
    error?.traceId,
    error?.issues,
  )
}

/** Tải một file lên, báo tiến độ từ 0 tới 1. */
export async function upload(
  path: string,
  file: FileSource,
  mime: string,
  onProgress: (part: number) => void,
): Promise<FileInfo> {
  const headers = { ...transport.headers(), 'content-type': mime || 'application/octet-stream' }
  const reply = await transport.upload(transport.origin + path, file, headers, onProgress)
  return readReply(reply.status, reply.body) as FileInfo
}

const query = (params: Record<string, string | number | undefined>) => {
  const entries = Object.entries(params).filter(([, value]) => value !== undefined)
  return new URLSearchParams(entries.map(([key, value]) => [key, String(value)])).toString()
}

export type ServerLogin =
  { method: 'password'; username: string; password: string } | { method: 'key'; key: string }
export interface NewServer {
  name: string
  baseUrl: string
  login: ServerLogin
  maxConcurrentRuns: number
}
type Connected = { server: AgentServer; profiles: AgentProfile[] }
export type NewAgent = Pick<Agent, 'serverId' | 'profile' | 'name' | 'role' | 'color' | 'shape'> & {
  newProfile?: { instructions: string }
}
export type NewApiKey = { name: string; permissions: Permission[]; expiresInDays?: number }
export type AgentChange = Partial<Omit<Agent, 'id' | 'serverId' | 'profile'>> & {
  userIds?: string[]
}

export type TopicChange = Partial<Pick<Topic, 'title' | 'icon' | 'pinned' | 'closed' | 'task'>>

export type HistoryPage = { userId?: string; before?: string; limit: number }
export type GroupInput = Pick<PermissionGroup, 'name' | 'permissions' | 'agentIds'>

export type MemberChange = Partial<
  Record<'addUsers' | 'removeUsers' | 'addAgents' | 'removeAgents', string[]>
>
export type NewAccount = {
  token: string
  name: string
  email: string
  password: string
  locale: string
}

/** Link chỉ hiện một lần. `sent` cho biết đã gửi qua email chưa. */
export type SentLink = { url: string; sent: boolean }

export const api = {
  me: () => request<Me>('GET', '/v1/me'),
  updateProfile: (change: Partial<Profile> & { avatar?: string | null }) =>
    request('PATCH', '/v1/me', change),
  setLocale: (locale: Me['locale']) => request('POST', '/v1/me/locale', { locale }),
  setTheme: (theme: string) => request('POST', '/v1/me/theme', { theme }),
  setWallpaper: (wallpaper: string) => request('POST', '/v1/me/wallpaper', { wallpaper }),
  setReading: (reading: Me['reading']) => request('POST', '/v1/me/reading', reading),
  signIn: (email: string, password: string) =>
    request('POST', '/auth/sign-in/email', { email, password }),
  sendCode: (email: string) => request('POST', '/auth/code', { email }),
  signInWithCode: (email: string, otp: string) =>
    request('POST', '/auth/sign-in/email-otp', { email, otp }),
  signInWith: (provider: SignInProvider, next: string) =>
    request<{ url: string }>('POST', '/auth/sign-in/social', { provider, next }),
  signOut: () => request('POST', '/auth/sign-out', {}),
  setup: (body: NewAccount) => request('POST', '/auth/setup', body),
  join: (body: NewAccount) => request('POST', '/auth/join', body),
  resetPassword: (token: string, password: string) =>
    request('POST', '/auth/reset', { token, password }),

  forgotPassword: (email: string) => request('POST', '/auth/forgot', { email }),

  organization: () => request<Organization>('GET', '/v1/organization'),
  updateOrganization: (change: { name?: string; logo?: string | null }) =>
    request<Organization>('PATCH', '/v1/organization', change),
  mail: () => request<{ settings: MailSettings | null }>('GET', '/v1/mail'),
  saveMail: (body: MailSettings & { password?: string }) => request('POST', '/v1/mail', body),
  turnOffMail: () => request('DELETE', '/v1/mail'),

  accounts: () => request<List<Account> & { invites: Invite[] }>('GET', '/v1/accounts'),
  setRole: (id: string, role: GrantableRole) =>
    request<Account>('POST', `/v1/accounts/${id}/role`, { role }),
  setDisabled: (id: string, disabled: boolean) =>
    request<Account>('POST', `/v1/accounts/${id}/disabled`, { disabled }),
  setGroups: (id: string, groupIds: string[]) =>
    request<Account>('POST', `/v1/accounts/${id}/groups`, { groupIds }),
  setAccountAgent: (id: string, agentId: string, allowed: boolean) =>
    request<Account>('POST', `/v1/accounts/${id}/agents`, { agentId, allowed }),
  signOutEverywhere: (id: string) => request('POST', `/v1/accounts/${id}/sign-out`, {}),
  signIns: (page: HistoryPage) => request<List<SignIn>>('GET', `/v1/sign-ins?${query(page)}`),
  audit: (page: HistoryPage & { area: 'all' | 'admin' }) =>
    request<List<AuditEntry>>('GET', `/v1/audit?${query(page)}`),
  accountAccess: (id: string) => request<Access>('GET', `/v1/accounts/${id}/access`),
  permissionGroups: () => request<List<PermissionGroup>>('GET', '/v1/permission-groups'),
  createGroup: (body: GroupInput) => request<{ id: string }>('POST', '/v1/permission-groups', body),
  updateGroup: (id: string, body: GroupInput) =>
    request('PATCH', `/v1/permission-groups/${id}`, body),
  setGroupMembers: (id: string, userIds: string[]) =>
    request('POST', `/v1/permission-groups/${id}/members`, { userIds }),
  deleteGroup: (id: string) => request('DELETE', `/v1/permission-groups/${id}`),
  passwordLink: (id: string) => request<SentLink>('POST', `/v1/accounts/${id}/password-link`, {}),
  invite: (body: { label: string; email?: string; role: GrantableRole }) =>
    request<SentLink>('POST', '/v1/invites', body),
  revokeInvite: (id: string) => request('DELETE', `/v1/invites/${id}`),

  system: () => request<System>('GET', '/v1/system'),
  saveSystem: (change: Partial<SystemSettings>) => request('PATCH', '/v1/system', change),
  checkVersion: () => request('POST', '/v1/system/check-version', {}),
  startUpdate: () => request('POST', '/v1/system/update', {}),
  backups: () => request<List<Backup>>('GET', '/v1/backups'),
  startBackup: () => request('POST', '/v1/backups', {}),
  startRestore: (id: string) => request('POST', `/v1/backups/${id}/restore`, {}),

  conversations: () =>
    request<List<Conversation> & { history: string | null }>('GET', '/v1/conversations'),
  createChannel: (body: { title: string; memberIds: string[]; agentIds: string[] }) =>
    request<Conversation>('POST', '/v1/conversations', body),
  updateChannel: (
    id: string,
    body: { title?: string; look?: ChannelLook | null; avatar?: string | null },
  ) => request<Conversation>('PATCH', `/v1/conversations/${id}`, body),
  members: (id: string) => request<List<Person>>('GET', `/v1/conversations/${id}/members`),
  changeMembers: (id: string, change: MemberChange) =>
    request('POST', `/v1/conversations/${id}/members`, change),
  setPreferences: (
    id: string,
    change: { muted?: boolean; pinned?: boolean; wallpaper?: string | null },
  ) => request<Conversation>('POST', `/v1/conversations/${id}/preferences`, change),
  setTtl: (id: string, ttlHours: Conversation['ttlHours']) =>
    request<Conversation>('POST', `/v1/conversations/${id}/ttl`, { ttlHours }),
  board: (id: string) => request<List<BoardItem>>('GET', `/v1/conversations/${id}/board`),
  addToBoard: (id: string, item: NewBoardItem) =>
    request('POST', `/v1/conversations/${id}/board`, item),
  reorderPins: (id: string, ids: string[]) =>
    request('POST', `/v1/conversations/${id}/board/order`, { ids }),
  removeFromBoard: (itemId: string) => request('DELETE', `/v1/board/${itemId}`),
  vote: (itemId: string, option: number | null) =>
    request('POST', `/v1/board/${itemId}/vote`, { option }),
  /** Không có mã cuộc trò chuyện là lấy ở mọi nơi mình đang tham gia. */
  sharedFiles: (id: string | undefined, range: SharedRange & { kind: 'image' | 'file' }) =>
    request<List<SharedFile>>('GET', `${roomPath(id)}/files?${query(range)}`),
  sharedLinks: (id: string | undefined, range: SharedRange) =>
    request<List<SharedLink>>('GET', `${roomPath(id)}/links?${query(range)}`),
  typing: ({
    conversationId,
    ...place
  }: {
    conversationId: string
    threadId: string | null
    topicId: string | null
  }) => request('POST', `/v1/conversations/${conversationId}/typing`, place),
  people: () => request<List<Colleague>>('GET', '/v1/users'),
  messages: (id: string, range: PageRange) =>
    request<List<Message>>('GET', `/v1/conversations/${id}/messages?${query({ ...range })}`),
  sendMessage: (
    id: string,
    body: {
      text: string
      clientId: string
      fileIds: string[]
      threadId: string | null
      topicId: string | null
      replyToId: string | null
      spoken?: boolean
    },
  ) => request<Message>('POST', `/v1/conversations/${id}/messages`, body),
  forward: (body: {
    messageId?: string
    fileId?: string
    conversationIds: string[]
    note: string
    clientId: string
  }) => request<{ messages: Message[] }>('POST', '/v1/messages/forward', body),
  uploadFile: (
    id: string,
    file: { name: string; mime: string; duration?: number },
    body: FileSource,
    onProgress: (part: number) => void,
  ) =>
    upload(
      `/v1/conversations/${id}/files?${query({ name: file.name, duration: file.duration })}`,
      body,
      file.mime,
      onProgress,
    ),
  file: (id: string) => request<FileInfo>('GET', `/v1/files/${id}`),
  markRead: (id: string, seq: number, topicId?: string) =>
    request('POST', `/v1/conversations/${id}/read`, { seq, topicId }),
  setTopics: (id: string, enabled: boolean) =>
    request<Conversation>('POST', `/v1/conversations/${id}/topics-enabled`, { enabled }),
  createTopic: (id: string, body: { title: string; icon: string; task?: boolean }) =>
    request<Topic>('POST', `/v1/conversations/${id}/topics`, body),
  updateTopic: (topicId: string, change: TopicChange) =>
    request('PATCH', `/v1/topics/${topicId}`, change),
  muteTopic: (topicId: string, muted: boolean) =>
    request('POST', `/v1/topics/${topicId}/mute`, { muted }),
  deleteTopic: (topicId: string) => request('DELETE', `/v1/topics/${topicId}`),

  voice: {
    status: (id: string) => request<VoiceStatus>('GET', `/v1/conversations/${id}/voice`),
    hear: (id: string, mime: string, audio: string) =>
      request<{ text: string }>(
        'POST',
        `/v1/conversations/${id}/voice/hear`,
        { mime, audio },
        90_000,
      ),
    speak: (id: string, text: string) =>
      request<{ mime: string; audio: string }>(
        'POST',
        `/v1/conversations/${id}/voice/speak`,
        { text },
        60_000,
      ),
    open: (id: string, topicId: string | null, sdp: string) =>
      request<LiveCall>('POST', `/v1/conversations/${id}/voice/open`, { topicId, sdp }, 50_000),
    close: (id: string, releaseId: string) =>
      request('POST', `/v1/conversations/${id}/voice/close`, { releaseId }),
  },
  screen: {
    status: (agentId: string) => request<ScreenStatus>('GET', `/v1/agents/${agentId}/screen`),
    start: (agentId: string) => request('POST', `/v1/agents/${agentId}/screen/start`, {}, 70_000),
    stop: (agentId: string) => request('POST', `/v1/agents/${agentId}/screen/stop`, {}, 70_000),
    setAutoStart: (agentId: string, enabled: boolean) =>
      request('POST', `/v1/agents/${agentId}/screen/auto-start`, { enabled }),
    install: (agentId: string) => request('POST', `/v1/agents/${agentId}/screen/install`, {}),
    installProgress: (agentId: string) =>
      request<ScreenInstall>('GET', `/v1/agents/${agentId}/screen/install`),
  },
  botVoice: (agentId: string) => request<VoiceCheck>('GET', `/v1/agents/${agentId}/voice`),
  setUpBotVoice: (agentId: string, language: Me['locale']) =>
    request('POST', `/v1/agents/${agentId}/voice/setup`, { language }),
  setBotVoice: (agentId: string, voice: string) =>
    request('POST', `/v1/agents/${agentId}/voice`, { voice }),
  react: (messageId: string, emoji: Emoji, on: boolean) =>
    request<{ reactions: Reaction[] }>('POST', `/v1/messages/${messageId}/reactions`, {
      emoji,
      on,
    }),
  reactions: (id: string, fromSeq: number, toSeq?: number) =>
    request<List<{ messageId: string; reactions: Reaction[] }>>(
      'GET',
      `/v1/conversations/${id}/reactions?${query({ fromSeq, toSeq })}`,
    ),
  search: (q: string, before?: string) =>
    request<List<Message>>('GET', `/v1/search?${query({ q, before })}`),

  runs: (id: string) => request<List<Run>>('GET', `/v1/conversations/${id}/runs?limit=50`),
  activeRuns: () => request<List<Run>>('GET', '/v1/runs/active'),
  stopRun: (id: string) => request<Run>('POST', `/v1/runs/${id}/stop`, {}),
  retryRun: (id: string) => request<Run>('POST', `/v1/runs/${id}/retry`, {}),
  approvals: () => request<List<PendingApproval>>('GET', '/v1/approvals'),
  reviews: () => request<List<PendingReview>>('GET', '/v1/reviews'),
  reviewFiles: (messageId: string, body: { approve: boolean; note?: string }) =>
    request<Message>('POST', `/v1/messages/${messageId}/review`, body),
  decide: (id: string, decision: string) =>
    request<Run>('POST', `/v1/approvals/${id}/decide`, { decision }),

  pushKey: () => request<{ publicKey: string }>('GET', '/v1/push/key'),
  subscribePush: (body: { endpoint: string; p256dh: string; auth: string }) =>
    request('POST', '/v1/push/subscribe', body),
  registerDevice: (body: { token: string; platform: 'android' | 'ios' }) =>
    request('POST', '/v1/push/devices', body),
  unsubscribePush: () => request('POST', '/v1/push/unsubscribe', {}),
  testPush: () => request('POST', '/v1/push/test', {}),

  agents: () => request<List<Agent>>('GET', '/v1/agents'),
  createAgent: (body: NewAgent) => request<Agent>('POST', '/v1/agents', body),
  updateAgent: (id: string, body: AgentChange) => request<Agent>('PATCH', `/v1/agents/${id}`, body),
  draftBots: (serverId: string, sentence: string, language: 'vi' | 'en') =>
    request<List<BotDraft>>('POST', `/v1/agent-servers/${serverId}/drafts`, {
      request: sentence,
      language,
    }),
  instructions: (id: string) =>
    request<{ instructions: string }>('GET', `/v1/agents/${id}/instructions`),
  setInstructions: (id: string, instructions: string) =>
    request('PATCH', `/v1/agents/${id}/instructions`, { instructions }),
  apiKeys: () => request<List<ApiKey>>('GET', '/v1/api-keys'),
  createApiKey: (body: NewApiKey) =>
    request<{ key: ApiKey; token: string }>('POST', '/v1/api-keys', body),
  revokeApiKey: (id: string) => request('DELETE', `/v1/api-keys/${id}`),
  skills: (id: string) => request<List<AgentSkill>>('GET', `/v1/agents/${id}/skills`),
  setSkill: (id: string, name: string, enabled: boolean) =>
    request('POST', `/v1/agents/${id}/skills`, { name, enabled }),
  agentUsers: (id: string) => request<{ userIds: string[] }>('GET', `/v1/agents/${id}/users`),
  openPerson: (userId: string) =>
    request<Conversation>('POST', `/v1/users/${userId}/conversation`, {}),
  botToken: (agentId: string) =>
    request<{ token: BotToken | null }>('GET', `/v1/agents/${agentId}/token`),
  issueBotToken: (agentId: string) =>
    request<{ token: BotToken }>('POST', `/v1/agents/${agentId}/token`, {}),
  revokeBotToken: (agentId: string) => request('DELETE', `/v1/agents/${agentId}/token`),
  dataTools: (agentId: string) =>
    request<{ supported: boolean; connected: boolean }>('GET', `/v1/agents/${agentId}/data-tools`),
  /** Hermes nối ngược lại Simple để thử nên có thể mất gần một phút. */
  connectDataTools: (agentId: string) =>
    request<{ tools: number }>('POST', `/v1/agents/${agentId}/data-tools`, {}, 90_000),
  disconnectDataTools: (agentId: string) => request('DELETE', `/v1/agents/${agentId}/data-tools`),
  botChats: (agentId: string) => request<List<BotChat>>('GET', `/v1/agents/${agentId}/chats`),
  openAgent: (id: string) => request<Conversation>('POST', `/v1/agents/${id}/conversation`, {}),
  servers: () => request<List<AgentServer>>('GET', '/v1/agent-servers'),
  connectServer: (body: NewServer) => request<Connected>('POST', '/v1/agent-servers', body),
  reconnectServer: (id: string, login: ServerLogin) =>
    request<Connected>('POST', `/v1/agent-servers/${id}/reconnect`, { login }),
  connectMachine: (machineId: string) =>
    request<Connected>('POST', `/v1/machines/${machineId}/agent-servers`, {}),
  machines: () => request<List<Machine>>('GET', '/v1/machines'),
  addMachine: (name: string) => request<MachineInvite>('POST', '/v1/machines', { name }),
  renewMachineCode: (id: string) => request<MachineInvite>('POST', `/v1/machines/${id}/code`),
  disconnectMachine: (id: string) =>
    request<{ removed: boolean }>('POST', `/v1/machines/${id}/disconnect`),
  profiles: (id: string) => request<List<AgentProfile>>('GET', `/v1/agent-servers/${id}/profiles`),
}

export type Api = typeof api
