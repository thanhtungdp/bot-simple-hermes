import {
  type AgentAdapter,
  type AgentEndpoint,
  AgentError,
  type StartRun,
} from '@simple/agent-core'
import { z } from 'zod'
import { attachFiles } from './attachments'
import { PromptContext } from './events'
import { SEND_FILES_NOTE } from './media'
import { models } from './models'
import { profiles } from './profiles'
import { parseRef, Receipt, type RunRef, streamRun } from './run-stream'
import { screen } from './screen'
import { downloadFile, listSkills, setSkill, signIn, transcribe } from './session'
import { type HermesSocket, openSocket } from './socket'
import { tools } from './tools'
import { countBefore, usageSince } from './usage'
import { voice } from './voice'

const Profiles = z.looseObject({
  profiles: z.array(
    z.looseObject({
      name: z.string(),
      display_name: z.string().nullish(),
      is_default: z.boolean().default(false),
      model: z.string().nullish(),
    }),
  ),
})
const Session = z.looseObject({
  session_id: z.string(),
  replay_epoch: z.string(),
  last_sequence: z.number(),
})

async function withSocket<T>(endpoint: AgentEndpoint, use: (socket: HermesSocket) => Promise<T>) {
  const socket = await openSocket(endpoint)
  try {
    return await use(socket)
  } finally {
    socket.close()
  }
}

const profileParam = ({ profile }: AgentEndpoint) => (profile ? { profile } : {})

/**
 * Phiên `tool` là loại Hermes dành cho ứng dụng tích hợp: không lẫn vào danh sách chat của Desktop.
 * `follow_profile_config` để đổi mô hình trên Hermes thì các cuộc trò chuyện cũ cũng đổi theo.
 */
const createSession = (socket: HermesSocket, endpoint: AgentEndpoint, requestId: string) =>
  socket.call(
    'session.create',
    {
      request_id: requestId,
      source: 'tool',
      follow_profile_config: true,
      ...profileParam(endpoint),
    },
    Session,
  )

/**
 * Cuộc trò chuyện đã có phiên thì mở lại đúng phiên đó. Không tạo lại bằng mã cũ, vì Hermes từ chối
 * khi tham số tạo phiên khác lần đầu, ví dụ sau khi nâng cấp Simple.
 */
async function openSession(socket: HermesSocket, endpoint: AgentEndpoint, run: StartRun) {
  if (!run.previous) return createSession(socket, endpoint, run.sessionId)
  const { session } = parseRef(run.previous)
  try {
    return await socket.call(
      'session.resume',
      { session_id: session, omit_messages: true },
      Session,
    )
  } catch (error) {
    if (!(error instanceof AgentError && error.code === 'gone')) throw error
    return createSession(socket, endpoint, run.idempotencyKey)
  }
}

const Answer = z.looseObject({ text: z.string() })
const Steered = z.looseObject({ status: z.string() })
const ASK_TIMEOUT_MS = 90_000
const MAX_ANSWER_TOKENS = 8_192

/** Nối qua dashboard hoặc Webapp của Hermes, cùng đường mà Hermes Desktop dùng. */
export const hermesAdapter: AgentAdapter = {
  login: signIn,

  check: (endpoint) =>
    withSocket(endpoint, async (socket) => {
      const { profiles } = await socket.call('profiles.list', {}, Profiles)
      return {
        profiles: profiles.map((item) => ({
          id: item.is_default ? null : item.name,
          name: item.display_name || item.name,
          model: item.model ?? null,
        })),
      }
    }),

  start: (endpoint, run) =>
    withSocket(endpoint, async (socket) => {
      const session = await openSession(socket, endpoint, run)
      const [notes, before] = await Promise.all([
        attachFiles(socket, session.session_id, run.files),
        countBefore(endpoint, session.session_id),
      ])
      const receipt = await socket.call(
        'prompt.submit',
        {
          session_id: session.session_id,
          submission_id: run.idempotencyKey,
          text: [run.input, ...notes, SEND_FILES_NOTE].filter(Boolean).join('\n'),
          // Không có dòng này thì Hermes tưởng đang ở terminal: bot bỏ định dạng và không gửi file.
          surface: 'desktop',
        },
        Receipt,
      )
      const ref: RunRef = {
        session: session.session_id,
        admission: receipt.admission_id,
        epoch: session.replay_epoch,
        seq: session.last_sequence,
        before,
      }
      return { externalId: JSON.stringify(ref) }
    }),

  events: streamRun,

  usage: (endpoint, externalId) => {
    const { session, before } = parseRef(externalId)
    return usageSince(endpoint, session, before)
  },

  readFile: (endpoint, externalId, file) =>
    downloadFile(endpoint, parseRef(externalId).session, file),

  stop: (endpoint, externalId) =>
    withSocket(endpoint, async (socket) => {
      const { session, admission } = parseRef(externalId)
      await socket.call('session.resume', { session_id: session, omit_messages: true }, z.unknown())
      await socket.call(
        'prompt.cancel',
        { session_id: session, admission_id: admission },
        z.unknown(),
      )
    }),

  respond: (endpoint, externalId, prompt, answer) =>
    withSocket(endpoint, async (socket) => {
      const { session } = parseRef(externalId)
      const { generation } = PromptContext.parse(prompt.context)
      const isQuestion = prompt.kind === 'question'
      await socket.call('session.resume', { session_id: session, omit_messages: true }, z.unknown())
      await socket.call(
        isQuestion ? 'clarify.respond' : 'approval.respond',
        {
          session_id: session,
          execution_generation: generation,
          prompt_id: prompt.externalId,
          [isQuestion ? 'answer' : 'choice']: answer,
        },
        z.unknown(),
      )
    }),

  steer: (endpoint, externalId, text) =>
    withSocket(endpoint, async (socket) => {
      const { session } = parseRef(externalId)
      await socket.call('session.resume', { session_id: session, omit_messages: true }, z.unknown())
      const { status } = await socket.call('session.steer', { session_id: session, text }, Steered)
      return status === 'queued'
    }),

  ask: (endpoint, { instructions, input }) =>
    withSocket(endpoint, async (socket) => {
      const request = {
        instructions,
        input,
        max_tokens: MAX_ANSWER_TOKENS,
        ...profileParam(endpoint),
      }
      return (await socket.call('llm.oneshot', request, Answer, ASK_TIMEOUT_MS)).text
    }),

  transcribe,
  voice,
  screen,

  tools,
  profiles,
  models,

  skills: { list: listSkills, set: setSkill },
}
