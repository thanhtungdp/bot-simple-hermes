import { type Form, NewForm } from '@simple/contracts'
import { type Db, dataForms, type Tx } from '@simple/db'
import { and, asc, eq, sql } from 'drizzle-orm'
import { notFound } from '../../kernel/errors'
import { randomToken } from '../../platform/crypto'

export type FormRow = Omit<typeof dataForms.$inferSelect, 'config'> & { config: NewForm }

const read = (row: typeof dataForms.$inferSelect): FormRow => ({
  ...row,
  config: NewForm.parse(row.config),
})

export const toForm = ({ config, ...row }: FormRow, publicUrl: string): Form => ({
  ...config,
  id: row.id,
  tableId: row.tableId,
  url: new URL(`/f/${row.token}`, publicUrl).href,
  enabled: row.enabled,
  submissions: row.submissions,
  createdAt: row.createdAt.toISOString(),
})

export const findForms = async (tx: Tx, tableId: string) =>
  (
    await tx
      .select()
      .from(dataForms)
      .where(eq(dataForms.tableId, tableId))
      .orderBy(asc(dataForms.id))
  ).map(read)

export async function getForm(tx: Tx, id: string): Promise<FormRow> {
  const [row] = await tx.select().from(dataForms).where(eq(dataForms.id, id))
  if (!row) throw notFound('biểu mẫu')
  return read(row)
}

/** Biểu mẫu đang mở. Đã tắt hay không có thì báo như nhau. */
export async function getOpenForm(db: Db | Tx, by: { token: string } | { id: string }) {
  const match = 'id' in by ? eq(dataForms.id, by.id) : eq(dataForms.token, by.token)
  const [row] = await db
    .select()
    .from(dataForms)
    .where(and(match, eq(dataForms.enabled, true)))
  if (!row) throw notFound('biểu mẫu')
  return read(row)
}

export async function insertForm(
  tx: Tx,
  input: { tableId: string; config: NewForm; createdBy: string },
) {
  const [row] = await tx
    .insert(dataForms)
    .values({ ...input, token: randomToken(16) })
    .returning()
  if (!row) throw new Error('Không tạo được biểu mẫu')
  return read(row)
}

export const saveForm = (tx: Tx, id: string, values: { config: NewForm; enabled: boolean }) =>
  tx.update(dataForms).set(values).where(eq(dataForms.id, id))

export const countSubmission = (tx: Tx, id: string) =>
  tx
    .update(dataForms)
    .set({ submissions: sql`${dataForms.submissions} + 1` })
    .where(eq(dataForms.id, id))
