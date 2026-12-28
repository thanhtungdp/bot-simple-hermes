import { hostname, platform } from 'node:os'
import { z } from 'zod'
import { type Config, saveConfig } from './home'

const Paired = z.object({ token: z.string(), name: z.string() })
const Refused = z.object({ error: z.object({ message: z.string() }) })

/** Đổi mã dùng một lần lấy khóa riêng của máy này. */
export async function pair(
  server: string,
  code: string,
): Promise<{ config: Config; name: string }> {
  const response = await fetch(`${server}/connect/pair`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code, hostname: hostname().slice(0, 200), platform: platform() }),
  })
  const body: unknown = await response.json().catch(() => undefined)
  if (!response.ok) {
    const refused = Refused.safeParse(body)
    throw new Error(refused.success ? refused.data.error.message : `HTTP ${response.status}`)
  }
  const { token, name } = Paired.parse(body)
  const config = { server, token }
  saveConfig(config)
  return { config, name }
}
