import { randomBytes } from 'node:crypto'
import type { Machine } from '@simple/contracts'
import { agentServers, type Db, type MachineAgent, machines, type Tx } from '@simple/db'
import { and, asc, eq, gt, type SQL, sql } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import { hashToken, randomToken } from '../../platform/crypto'

const CODE_MS = 15 * 60_000
/** Đường dây tự báo còn sống mỗi 20 giây. API chết đột ngột thì sau chừng này coi như máy đã tắt. */
const ALIVE_MS = 60_000

type Row = typeof machines.$inferSelect

export const isOnline = ({ seenAt }: Pick<Row, 'seenAt'>) =>
  seenAt !== null && seenAt.getTime() > Date.now() - ALIVE_MS

/** Dùng trong câu truy vấn có bảng `agent_servers`: máy chủ không cần máy nào, hoặc máy đang bật. */
export const reachable = (): SQL =>
  sql`(${agentServers.machineId} is null or exists (
    select 1 from ${machines} where ${machines.id} = ${agentServers.machineId}
      and ${gt(machines.seenAt, new Date(Date.now() - ALIVE_MS))}))`

export const toMachine = (row: Row): Machine => ({
  id: row.id,
  name: row.name,
  status: !row.tokenHash ? 'pending' : isOnline(row) ? 'online' : 'offline',
  hostname: row.hostname,
  platform: row.platform,
  version: row.version,
  agents: row.agents,
  seenAt: row.seenAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
})

export const findMachines = async (tx: Tx) =>
  (await tx.select().from(machines).orderBy(asc(machines.id))).map(toMachine)

export async function getMachine(db: Db | Tx, id: string) {
  const [row] = await db.select().from(machines).where(eq(machines.id, id))
  if (!row) throw notFound('máy')
  return row
}

const newCode = () => {
  // Chỉ gồm chữ và số: mã bắt đầu bằng gạch ngang thì `sh` tưởng là tùy chọn.
  const code = randomBytes(10).toString('hex')
  return { code, codeHash: hashToken(code), codeExpiresAt: new Date(Date.now() + CODE_MS) }
}

export async function insertMachine(tx: Tx, input: { name: string; createdBy: string }) {
  const { code, ...stored } = newCode()
  const [row] = await tx
    .insert(machines)
    .values({ ...input, ...stored })
    .returning()
  if (!row) throw new Error('Không thêm được máy')
  return { row, code }
}

/** Máy đang nối vẫn chạy cho tới khi mã mới được dùng, nên lỡ bấm cũng không làm bot dừng. */
export async function renewCode(tx: Tx, id: string) {
  const { code, ...stored } = newCode()
  const [row] = await tx.update(machines).set(stored).where(eq(machines.id, id)).returning()
  if (!row) throw notFound('máy')
  return { row, code }
}

const codeMatches = (code: string) =>
  and(eq(machines.codeHash, hashToken(code)), gt(machines.codeExpiresAt, new Date()))

/** Người đọc câu này đang ở Terminal của máy, nên viết bằng tiếng Anh như phần còn lại của lệnh cài. */
const usedCode = () =>
  new AppError('not_found', 'This code was used or has expired. Get a new command in Simple.')

export async function findByCode(db: Db, code: string) {
  const [row] = await db
    .select({ id: machines.id, name: machines.name })
    .from(machines)
    .where(codeMatches(code))
  if (!row) throw usedCode()
  return row
}

/** Mã chỉ đổi được một lần. Hai máy cùng dùng một mã thì chỉ máy đầu tiên được nhận. */
export async function redeemCode(
  tx: Tx,
  { code, ...about }: { code: string; hostname: string; platform: string },
) {
  const token = randomToken()
  const fresh = { codeHash: null, codeExpiresAt: null, agents: [], seenAt: null }
  const [row] = await tx
    .update(machines)
    .set({ ...about, ...fresh, tokenHash: hashToken(token) })
    .where(codeMatches(code))
    .returning()
  if (!row) throw usedCode()
  return { row, token }
}

export async function findByToken(db: Db, token: string) {
  const [row] = await db
    .select({ id: machines.id })
    .from(machines)
    .where(eq(machines.tokenHash, hashToken(token)))
  return row
}

export async function setSeen(db: Db, id: string, seenAt: Date | null) {
  await db.update(machines).set({ seenAt }).where(eq(machines.id, id))
}

export async function saveHello(
  db: Db,
  id: string,
  hello: { version: string; hostname: string; platform: string; agents: MachineAgent[] },
) {
  await db.update(machines).set(hello).where(eq(machines.id, id))
}

/** Còn bot đang dùng máy này thì giữ lại để nối lại sau, không thì xóa hẳn. */
export async function revokeMachine(tx: Tx, id: string): Promise<{ removed: boolean }> {
  await getMachine(tx, id)
  const [used] = await tx
    .select({ id: agentServers.id })
    .from(agentServers)
    .where(eq(agentServers.machineId, id))
    .limit(1)
  if (!used) {
    await tx.delete(machines).where(eq(machines.id, id))
    return { removed: true }
  }
  await tx
    .update(machines)
    .set({ tokenHash: null, codeHash: null, codeExpiresAt: null, seenAt: null })
    .where(eq(machines.id, id))
  return { removed: false }
}
