import type { AgentEndpoint, ScreenSetup } from '@simple/agent-core'
import { z } from 'zod'

export const Lease = z.looseObject({ holder: z.string(), viewer_hash: z.string().nullish() })
export const Status = z.looseObject({
  supported: z.boolean(),
  installed: z.boolean(),
  running: z.boolean(),
  blocker: z.string().nullish(),
  install_command: z.string().nullish(),
  placement: z.string().default('gateway'),
  profile_key: z.string(),
  lease: Lease,
})
export const profileOf = ({ profile }: AgentEndpoint) => (profile ? { profile } : {})

export function setupOf(status: z.infer<typeof Status>): ScreenSetup | null {
  if (!status.supported) return 'unsupported'
  if (status.installed) return null
  if (status.placement !== 'gateway') return 'sandbox'
  return status.install_command ? 'install' : 'manual'
}

/** Image của Hermes không kèm danh sách gói, nên lệnh apt chạy tay phải tải danh sách trước. */
export function rootCommand(command: string | null | undefined) {
  if (!command) return null
  const bare = command.replace(/^sudo /, '')
  return bare.startsWith('apt-get ') ? `apt-get update && ${bare}` : bare
}
