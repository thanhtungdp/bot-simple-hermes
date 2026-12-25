import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Backup, BackupId, type BackupReason } from '@simple/contracts'
import { sql } from 'drizzle-orm'
import { migrate } from '../../../platform/bootstrap'
import type { Config } from '../../../platform/config'
import type { Services } from '../../../platform/services'
import { writeSetting } from '../../../platform/settings'
import { VERSION } from '../../../version'
import { assertInPool, copyToPool, prunePool, returnFromPool } from './file-pool'
import { dumpDatabase, replaceDatabase } from './postgres-tools'

const KEEP = 14
const DRAFT = '.tmp'

const folder = ({ DATA_DIR }: Config) => join(DATA_DIR, 'backups')
const poolOf = (config: Config) => join(folder(config), 'files')
const DUMP = 'database.dump'
const KEYS = 'files.txt'
const INFO = 'info.json'

const newId = () => `${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}Z`

/** Mới nhất đứng trước. Thư mục viết dở hoặc hỏng thì bỏ qua. */
export async function listBackups(config: Config): Promise<Backup[]> {
  const names = await readdir(folder(config)).catch(() => [])
  const found = await Promise.all(
    names
      .filter((name) => BackupId.safeParse(name).success)
      .map(async (name) => {
        try {
          return Backup.parse(JSON.parse(await readFile(join(folder(config), name, INFO), 'utf8')))
        } catch {
          return undefined
        }
      }),
  )
  return found
    .filter((item) => item !== undefined)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

const keysOf = async (config: Config, id: string) =>
  (await readFile(join(folder(config), id, KEYS), 'utf8')).split('\n').filter(Boolean)

/** `needed` là bản sắp được khôi phục, không xóa dù đã cũ nhất. */
async function prune(config: Config, needed?: string) {
  const backups = await listBackups(config)
  const isKept = ({ id }: Backup, index: number) => index < KEEP || id === needed
  for (const { id } of backups.filter((backup, index) => !isKept(backup, index))) {
    await rm(join(folder(config), id), { recursive: true, force: true })
  }
  const kept = await Promise.all(backups.filter(isKept).map(({ id }) => keysOf(config, id)))
  await prunePool(poolOf(config), new Set(kept.flat()))
}

export async function createBackup(
  { config, storage }: Services,
  reason: BackupReason,
  needed?: string,
): Promise<Backup> {
  const id = newId()
  const draft = join(folder(config), `${id}${DRAFT}`)
  await mkdir(draft, { recursive: true, mode: 0o700 })
  try {
    // Dữ liệu trước, file sau: mọi file mà dữ liệu nhắc tới đều đã nằm trong kho.
    await dumpDatabase(config, join(draft, DUMP))
    const { keys, bytes } = await copyToPool(storage, poolOf(config))
    const backup: Backup = {
      id,
      createdAt: new Date().toISOString(),
      reason,
      version: VERSION,
      bytes: bytes + (await stat(join(draft, DUMP))).size,
    }
    await writeFile(join(draft, KEYS), keys.join('\n'))
    await writeFile(join(draft, INFO), JSON.stringify(backup))
    await rename(draft, join(folder(config), id))
    await prune(config, needed)
    return backup
  } catch (error) {
    await rm(draft, { recursive: true, force: true })
    throw error
  }
}

/** Cắt mọi kết nối khác để không ai ghi vào dữ liệu đang được thay. */
const dropOtherConnections = ({ db }: Services) =>
  db.execute(sql`select pg_terminate_backend(pid) from pg_stat_activity
    where datname = current_database() and pid <> pg_backend_pid()`)

/** Trước khi gọi, API phải đang từ chối yêu cầu và Worker không còn làm việc gì khác. */
export async function restoreBackup(services: Services, id: string) {
  const { config, storage } = services
  const keys = await keysOf(config, id)
  await assertInPool(poolOf(config), keys)
  await dropOtherConnections(services)
  await replaceDatabase(config, join(folder(config), id, DUMP))
  // Bản sao lưu có thể thuộc phiên bản cũ hơn bản đang chạy.
  await migrate(config)
  await services.db.transaction((tx) => writeSetting(tx, 'history', crypto.randomUUID()))
  await returnFromPool(storage, poolOf(config), keys)
}
