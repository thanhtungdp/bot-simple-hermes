import { statfs } from 'node:fs/promises'
import type { HealthItem } from '@simple/contracts'
import { agentServers } from '@simple/db'
import { sql } from 'drizzle-orm'
import type { Services } from '../../platform/services'
import { getMachine, isOnline } from '../machines'
import { isWorkerAlive } from './state-files'

const CHECK_MS = 5_000
/** Đĩa còn ít hơn mức này thì báo, vì sao lưu và cập nhật đều cần chỗ trống. */
const LOW_DISK = 0.1

const works = async (check: Promise<unknown>) => {
  let timer: NodeJS.Timeout | undefined
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('quá lâu')), CHECK_MS)
  })
  try {
    await Promise.race([check, late])
    return true
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

export async function diskOf({ config }: Services) {
  try {
    const { blocks, bavail, bsize } = await statfs(config.DATA_DIR)
    return { totalBytes: blocks * bsize, usedBytes: (blocks - bavail) * bsize }
  } catch {
    return null
  }
}

/** Chỉ hỏi máy chủ agent có trả lời không, không đăng nhập và không gửi gì. */
const reach = (url: string) =>
  fetch(url, { signal: AbortSignal.timeout(CHECK_MS), redirect: 'manual' })

const machineOn = async ({ db }: Services, id: string) => isOnline(await getMachine(db, id))

export async function checkHealth(services: Services): Promise<HealthItem[]> {
  const { db, storage, config } = services
  const servers = await db.select().from(agentServers)
  const [database, files, worker, disk, ...agents] = await Promise.all([
    works(db.execute(sql`select 1`)),
    works(storage.get('health')),
    isWorkerAlive(config),
    diskOf(services),
    ...servers.map((server) =>
      server.machineId ? machineOn(services, server.machineId) : works(reach(server.baseUrl)),
    ),
  ])
  const part = (id: HealthItem['id'], ok: boolean) => ({ id, ok, name: null })
  return [
    part('database', database),
    part('storage', files),
    part('worker', worker),
    part('disk', disk === null || disk.usedBytes < disk.totalBytes * (1 - LOW_DISK)),
    ...servers.map(({ name }, index) => ({
      id: 'agent' as const,
      ok: agents[index] ?? false,
      name,
    })),
  ]
}
