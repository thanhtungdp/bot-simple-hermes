import { type Db, type Tx, users } from '@simple/db'
import { and, eq, isNull } from 'drizzle-orm'

export async function findActiveUser(db: Db | Tx, id: string) {
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, id), isNull(users.disabledAt)))
  return user
}

export async function createOwner(
  db: Db | Tx,
  input: { name: string; email: string; locale?: 'vi' | 'en' },
) {
  const [user] = await db
    .insert(users)
    .values({ ...input, role: 'owner' })
    .returning()
  if (!user) throw new Error('Không tạo được chủ sở hữu')
  return user
}
