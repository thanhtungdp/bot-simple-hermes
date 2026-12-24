import { type AgentEndpoint, AgentError, type AgentVoice } from '@simple/agent-core'
import { z } from 'zod'
import { callSignedIn, profileQuery, readJson } from './session'

const SPEAK_TIMEOUT_MS = 60_000
/** Hermes phải bắt tay với nhà cung cấp trước khi trả lời. */
const OPEN_TIMEOUT_MS = 45_000
const ENGINE = 'gpt-live'

const Status = z.looseObject({
  selected: z.string().nullish(),
  engines: z.record(z.string(), z.looseObject({ available: z.boolean() })).default({}),
})
const Config = z.looseObject({
  tts: z
    .looseObject({
      provider: z.string().nullish(),
      edge: z.looseObject({ voice: z.string().nullish() }).nullish(),
    })
    .nullish(),
})
const Speech = z.looseObject({ data_url: z.string(), mime_type: z.string() })
const Session = z.looseObject({
  transport: z.looseObject({ sdp: z.string() }),
  protocol: z.string().nullish(),
  release_id: z.string().nullish(),
})

async function post(endpoint: AgentEndpoint, path: string, body: object, timeoutMs?: number) {
  const url = `/api/audio/${path}${profileQuery(endpoint)}`
  const response = await callSignedIn(endpoint, url, 'POST', body, timeoutMs)
  if (response.ok) return response
  await response.body?.cancel()
  throw new AgentError('rejected', `Hermes chưa dùng được giọng nói (mã ${response.status})`)
}

/** Bản Hermes cũ chưa có gọi liền mạch thì coi như không có. */
async function hasLive(endpoint: AgentEndpoint) {
  const path = `/api/audio/voice-live/status${profileQuery(endpoint)}`
  const response = await callSignedIn(endpoint, path, 'GET')
  const parsed = Status.safeParse(await response.json().catch(() => undefined))
  if (!response.ok || !parsed.success) return false
  const { selected, engines } = parsed.data
  return selected !== 'chained' && engines[ENGINE]?.available === true
}

export const voice: AgentVoice = {
  status: async (endpoint) => {
    const config = async () =>
      readJson(await callSignedIn(endpoint, `/api/config${profileQuery(endpoint)}`, 'GET'), Config)
    const [live, { tts }] = await Promise.all([hasLive(endpoint), config()])
    const provider = tts?.provider ?? null
    return { live, provider, voice: provider === 'edge' ? (tts?.edge?.voice ?? null) : null }
  },

  speak: async (endpoint, text) => {
    const response = await post(endpoint, 'speak', { text }, SPEAK_TIMEOUT_MS)
    const { data_url, mime_type } = await readJson(response, Speech)
    const data = Buffer.from(data_url.slice(data_url.indexOf(',') + 1), 'base64')
    return { mime: mime_type, data }
  },

  setVoice: async (endpoint, voice) => {
    const path = `/api/config${profileQuery(endpoint)}`
    const config = { tts: { provider: 'edge', edge: { voice } } }
    const response = await callSignedIn(endpoint, path, 'PUT', { config })
    await response.body?.cancel()
    if (!response.ok) {
      throw new AgentError('rejected', `Hermes không cho đổi giọng (mã ${response.status})`)
    }
  },

  open: async (endpoint, { sdp, history }) => {
    const body = {
      engine: ENGINE,
      sdp,
      history: history.map(({ mine, text }) => ({
        type: 'message',
        role: mine ? 'user' : 'assistant',
        content: [{ type: mine ? 'input_text' : 'output_text', text }],
      })),
    }
    const response = await post(endpoint, 'voice-live/session', body, OPEN_TIMEOUT_MS)
    const { transport, protocol, release_id } = await readJson(response, Session)
    return {
      sdp: transport.sdp,
      dialect: protocol === 'frameless_bidi' ? 'frameless' : 'standard',
      releaseId: release_id ?? null,
    }
  },

  release: async (endpoint, releaseId) => {
    const body = { engine: ENGINE, release_id: releaseId }
    await (await post(endpoint, 'voice-live/release', body)).body?.cancel()
  },
}
