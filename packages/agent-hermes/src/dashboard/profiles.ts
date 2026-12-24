import { type AgentEndpoint, AgentError, type AgentProfiles } from '@simple/agent-core'
import { z } from 'zod'
import { callSignedIn, readJson } from './session'

/** Hermes chép skill, cài thư viện và bật profile mới trong cùng một lời gọi. */
const CREATE_TIMEOUT_MS = 120_000
const MAX_ID_LENGTH = 48

const Refusal = z.looseObject({ detail: z.string() })
const List = z.looseObject({ profiles: z.array(z.looseObject({ name: z.string() })) })
const Soul = z.looseObject({ content: z.string() })

/**
 * Mã profile chỉ gồm chữ thường không dấu, số và gạch ngang. Luôn bắt đầu bằng `bot-` để không trùng
 * các tên Hermes giữ riêng như `chat`, `test` hay `model`.
 */
export function profileId(name: string, taken: ReadonlySet<string>): string {
  const plain = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll('đ', 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^(bot-)+|^-+|-+$/g, '')
    .slice(0, MAX_ID_LENGTH)
    .replace(/-+$/, '')
  const base = plain && plain !== 'bot' ? `bot-${plain}` : 'bot'
  if (base !== 'bot' && !taken.has(base)) return base
  let number = 2
  while (taken.has(`${base}-${number}`)) number++
  return `${base}-${number}`
}

async function expectOk(response: Response) {
  if (response.ok) return response.body?.cancel()
  const refusal = Refusal.safeParse(await response.json().catch(() => undefined))
  const reason = refusal.success ? refusal.data.detail.slice(0, 300) : `mã ${response.status}`
  throw new AgentError('rejected', `Hermes không nhận: ${reason}`)
}

const soulPath = ({ profile }: AgentEndpoint) =>
  `/api/profiles/${encodeURIComponent(profile ?? 'default')}/soul`

export const profiles: AgentProfiles = {
  async create(endpoint, { name, description, instructions }) {
    const known = await readJson(await callSignedIn(endpoint, '/api/profiles', 'GET'), List)
    const id = profileId(name, new Set(known.profiles.map((profile) => profile.name)))
    const body = {
      name: id,
      clone_from: 'default',
      description,
      ...(instructions && { soul: instructions }),
    }
    await expectOk(await callSignedIn(endpoint, '/api/profiles', 'POST', body, CREATE_TIMEOUT_MS))
    return id
  },

  async instructions(endpoint) {
    const response = await callSignedIn(endpoint, soulPath(endpoint), 'GET')
    return (await readJson(response, Soul)).content
  },

  async setInstructions(endpoint, content) {
    await expectOk(await callSignedIn(endpoint, soulPath(endpoint), 'PUT', { content }))
  },
}
