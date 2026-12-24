import type { AgentAdapter, AgentEndpoint } from '@simple/agent-core'
import { z } from 'zod'
import { PromptContext } from './events'
import { parseRef, Receipt, type RunRef, streamRun } from './run-stream'
import { signIn } from './session'
import { type HermesSocket, openSocket } from './socket'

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
const Created = z.looseObject({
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

/** Phiên `tool` là loại Hermes dành cho ứng dụng tích hợp: không lẫn vào danh sách chat của Desktop. */
const createSession = (socket: HermesSocket, endpoint: AgentEndpoint, requestId: string) =>
  socket.call(
    'session.create',
    { request_id: requestId, source: 'tool', ...profileParam(endpoint) },
    Created,
  )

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
      const session = await createSession(socket, endpoint, run.sessionId)
      const receipt = await socket.call(
        'prompt.submit',
        { session_id: session.session_id, submission_id: run.idempotencyKey, text: run.input },
        Receipt,
      )
      const ref: RunRef = {
        session: session.session_id,
        admission: receipt.admission_id,
        epoch: session.replay_epoch,
        seq: session.last_sequence,
      }
      return { externalId: JSON.stringify(ref) }
    }),

  events: streamRun,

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
}
