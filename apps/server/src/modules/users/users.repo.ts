import type { Account, Role } from '@simple/contracts'
import { type Db, sessions, type Tx, users } from '@simple/db'
import { and, asc, eq, isNull } from 'drizzle-orm'

export async function findActiveUser(db: Db | Tx, id: string) {
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, id), isNull(users.disabledAt)))
  return user
}

export async function findUserByEmail(db: Db | Tx, email: string) {
  const [user] = await db.select().from(users).where(eq(users.email, email))
  return user
}

export async function createUser(
  db: Db | Tx,
  input: { name: string; email: string; role: Role; locale?: 'vi' | 'en' },
) {
  const [user] = await db.insert(users).values(input).returning()
  if (!user) throw new Error('Không tạo được người dùng')
  return user
}

export const findPeople = (tx: Tx) =>
  tx
    .select({ id: users.id, name: users.name, title: users.title, avatar: users.image })
    .from(users)
    .where(isNull(users.disabledAt))
    .orderBy(asc(users.name))

const toAccount = (row: typeof users.$inferSelect): Account => ({
  ...row,
  avatar: row.image,
  disabledAt: row.disabledAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
})

export const findAccounts = async (tx: Tx) =>
  (await tx.select().from(users).orderBy(asc(users.createdAt))).map(toAccount)

export async function updateAccount(
  tx: Tx,
  id: string,
  change: { role?: Role; disabledAt?: Date | null },
) {
  const [row] = await tx.update(users).set(change).where(eq(users.id, id)).returning()
  if (!row) throw new Error('Không cập nhật được tài khoản')
  return toAccount(row)
}

export const endSessions = (tx: Tx, userId: string) =>
  tx.delete(sessions).where(eq(sessions.userId, userId))
