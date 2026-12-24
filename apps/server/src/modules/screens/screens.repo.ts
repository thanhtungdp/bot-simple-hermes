import { agents, type Tx } from '@simple/db'
import { eq } from 'drizzle-orm'
import { notFound } from '../../kernel/errors'

export async function getScreenAgent(tx: Tx, id: string) {
  const [row] = await tx.select({ id: agents.id }).from(agents).where(eq(agents.id, id))
  if (!row) throw notFound('bot')
  return row
}
