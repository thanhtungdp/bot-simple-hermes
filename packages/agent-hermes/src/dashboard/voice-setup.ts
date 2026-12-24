import {
  type AgentEndpoint,
  AgentError,
  type AgentVoice,
  type VoiceCheck,
  type VoiceLanguage,
  type VoiceReadiness,
} from '@simple/agent-core'
import { z } from 'zod'
import { callSignedIn, profileQuery, readJson } from './session'

const LOCAL = 'local'
const EDGE = 'edge'
/** Cách Hermes cài phần mềm chép lời ngay trên máy của nó. */
const LOCAL_SETUP = 'faster_whisper'
/** Hai cỡ này nghe sai tiếng Việt nhiều. */
const WEAK_MODELS = ['tiny', 'base']
const GOOD_MODEL = 'small'
const VOICES: Record<VoiceLanguage, string> = {
  vi: 'vi-VN-HoaiMyNeural',
  en: 'en-US-AriaNeural',
}

const text = z.string().nullish()
const Service = z.looseObject({
  language: text,
  model: text,
  voice: text,
  api_key: text,
  base_url: text,
})
const Side = z
  .looseObject({ enabled: z.boolean().nullish(), provider: text, language: text })
  .nullish()
const Config = z.looseObject({ stt: Side, tts: Side })
const Toolset = z.looseObject({
  providers: z
    .array(
      z.looseObject({
        name: z.string(),
        stt_provider: text,
        tts_provider: text,
        is_active: z.boolean().default(false),
        status: text,
      }),
    )
    .default([]),
  stt_auto_provider: text,
})
const Action = z.looseObject({
  running: z.boolean(),
  exit_code: z.number().nullish(),
  lines: z.array(z.string()).default([]),
})
type Kind = 'stt' | 'tts'

async function read<T>(endpoint: AgentEndpoint, path: string, schema: z.ZodType<T>) {
  return readJson(await callSignedIn(endpoint, `${path}${profileQuery(endpoint)}`, 'GET'), schema)
}

/** Bản Hermes cũ chưa có đường này thì coi như không rõ, để cuộc gọi vẫn được thử. */
async function toolset(endpoint: AgentEndpoint, kind: Kind) {
  const path = `/api/tools/toolsets/${kind}/config${profileQuery(endpoint)}`
  const response = await callSignedIn(endpoint, path, 'GET')
  return Toolset.safeParse(await response.json().catch(() => undefined)).data
}

function pick(found: z.infer<typeof Toolset> | undefined, side: z.infer<typeof Side>, kind: Kind) {
  const idOf = (row: z.infer<typeof Toolset>['providers'][number]) => row[`${kind}_provider`]
  const rows = found?.providers ?? []
  const row =
    rows.find((item) => item.is_active) ??
    rows.find((item) => idOf(item) === (side?.provider || found?.stt_auto_provider))
  const id = (row && idOf(row)) || side?.provider || found?.stt_auto_provider || null
  const service = Service.safeParse(id ? side?.[id] : undefined).data
  return { id, name: row?.name ?? id, service, state: stateOf(row?.status, service) }
}

/** Hermes chỉ xét khóa trong biến môi trường, bỏ sót khóa và địa chỉ riêng ghi trong cấu hình. */
function stateOf(
  status: string | null | undefined,
  service: z.infer<typeof Service> | undefined,
): VoiceReadiness {
  if (service?.api_key || service?.base_url) return 'ready'
  if (status === 'needs_setup') return 'install'
  return status === 'needs_keys' || status === 'needs_auth' ? 'account' : 'ready'
}

async function look(endpoint: AgentEndpoint) {
  const [{ stt, tts }, hearing, speaking] = await Promise.all([
    read(endpoint, '/api/config', Config),
    toolset(endpoint, 'stt'),
    toolset(endpoint, 'tts'),
  ])
  const hear = pick(hearing, stt, 'stt')
  return {
    hear: { ...hear, state: stt?.enabled === false ? ('off' as const) : hear.state },
    speak: pick(speaking, tts, 'tts'),
    language: hear.service?.language || stt?.language || null,
    canHearLocally: hearing?.providers.find((row) => row.stt_provider === LOCAL)?.status,
  }
}

const reader = ({ speak }: Awaited<ReturnType<typeof look>>) => ({
  provider: speak.id,
  voice: speak.id === EDGE ? (speak.service?.voice ?? null) : null,
})

/** Đủ cả nghe và đọc thì mới gọi theo lượt được. */
export async function turnsOf(endpoint: AgentEndpoint) {
  const now = await look(endpoint)
  const turns = now.hear.state === 'ready' && now.speak.state === 'ready'
  return { turns, ...reader(now) }
}

async function installState(endpoint: AgentEndpoint): Promise<VoiceCheck['install']> {
  const path = `/api/actions/tools-post-setup/status${profileQuery(endpoint)}`
  const response = await callSignedIn(endpoint, path, 'GET')
  const action = Action.safeParse(await response.json().catch(() => undefined)).data
  if (!action) return { state: 'idle', line: null }
  const line = action.lines.findLast((item) => item.trim())?.trim() ?? null
  if (action.running) return { state: 'running', line }
  return action.exit_code ? { state: 'failed', line } : { state: 'idle', line: null }
}

export async function checkSpeech(endpoint: AgentEndpoint): Promise<Omit<VoiceCheck, 'live'>> {
  const now = await look(endpoint)
  const { hear, speak, language } = now
  return {
    ...reader(now),
    hearing: hear.state,
    speaking: speak.state,
    hearingService: hear.name,
    hearingLanguage: language,
    localModel: hear.id === LOCAL ? (hear.service?.model ?? null) : null,
    install:
      hear.state === 'install' ? await installState(endpoint) : { state: 'idle', line: null },
  }
}

async function send(endpoint: AgentEndpoint, method: 'POST' | 'PUT', path: string, body: object) {
  const url = `${path}${profileQuery(endpoint)}`
  const response = await callSignedIn(endpoint, url, method, body)
  await response.body?.cancel()
  if (!response.ok) {
    throw new AgentError('rejected', `Hermes không cho đổi cài đặt này (mã ${response.status})`)
  }
}

export const setUp: AgentVoice['setUp'] = async (endpoint, language) => {
  const { hear, speak, canHearLocally } = await look(endpoint)
  const keep = hear.id !== null && (hear.state === 'ready' || hear.state === 'off')
  const service = keep ? hear.id : LOCAL
  const model = hear.id === LOCAL ? hear.service?.model : undefined
  const weak = !model || WEAK_MODELS.includes(model)
  const stt = {
    enabled: true,
    language,
    ...(!keep && { provider: LOCAL }),
    ...(service === LOCAL && {
      local: { language: '', ...(weak && language !== 'en' && { model: GOOD_MODEL }) },
    }),
    // Dịch vụ khác đã đặt ngôn ngữ riêng thì ngôn ngữ chung không có tác dụng.
    ...(service && service !== LOCAL && hear.service?.language && { [service]: { language: '' } }),
  }
  const foreign = speak.id === EDGE && !speak.service?.voice?.startsWith(`${language}-`)
  const tts =
    speak.state !== 'ready' || foreign
      ? { provider: EDGE, [EDGE]: { voice: VOICES[language] } }
      : undefined
  await send(endpoint, 'PUT', '/api/config', { config: { stt, ...(tts && { tts }) } })
  if (service === LOCAL && canHearLocally === 'needs_setup') {
    await send(endpoint, 'POST', '/api/tools/toolsets/stt/post-setup', { key: LOCAL_SETUP })
  }
}
