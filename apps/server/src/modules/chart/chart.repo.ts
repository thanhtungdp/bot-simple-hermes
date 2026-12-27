import { Chart, type ChartState } from '@simple/contracts'
import { agents, orgChart, type Tx, users } from '@simple/db'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { AppError } from '../../kernel/errors'

const ONLY = 'main'
type Holder = ChartState['holders'][number]
const EMPTY: Chart = { departments: [], seats: [] }

const holdersOf = (chart: Chart) => [
  ...new Set(chart.seats.flatMap(({ holderId }) => holderId ?? [])),
]

/** Trong các mã này, mã nào là người, mã nào là bot. Mã đã bị xóa thì không có mặt. */
export async function findHolders(tx: Tx, ids: string[]) {
  const found = new Map<string, Holder>()
  if (ids.length === 0) return found
  const person = { id: users.id, name: users.name }
  for (const row of await tx.select(person).from(users).where(inArray(users.id, ids))) {
    found.set(row.id, { ...row, kind: 'person' })
  }
  const bot = { id: agents.id, name: agents.name }
  for (const row of await tx.select(bot).from(agents).where(inArray(agents.id, ids))) {
    found.set(row.id, { ...row, kind: 'bot' })
  }
  return found
}

export async function readChart(tx: Tx, withDraft: boolean): Promise<ChartState> {
  const [row] = await tx.select().from(orgChart).where(eq(orgChart.id, ONLY))
  const live = row ? Chart.parse(row.live) : EMPTY
  const draft = row ? Chart.parse(row.draft) : EMPTY
  const shown = withDraft ? [...holdersOf(live), ...holdersOf(draft)] : holdersOf(live)
  const holders = await findHolders(tx, shown)
  // Người hoặc bot đã bị xóa thì ghế thành ghế trống, không để lại mã không ai biết.
  const clean = (chart: Chart): Chart => ({
    ...chart,
    seats: chart.seats.map((seat) => {
      const gone = seat.holderId && !holders.has(seat.holderId)
      return gone ? { ...seat, holderId: null } : seat
    }),
  })
  return {
    live: clean(live),
    draft: withDraft ? clean(draft) : null,
    holders: [...holders.values()],
    version: row?.version ?? 0,
    publishedAt: row?.publishedAt?.toISOString() ?? null,
  }
}

type Change = Partial<Pick<typeof orgChart.$inferInsert, 'publishedAt' | 'publishedBy'>> & {
  draft?: Chart
  publish?: boolean
}

/** Chỉ ghi khi chưa ai lưu xen vào từ lúc người gọi đọc. Trả về số phiên bản mới. */
export async function writeChart(tx: Tx, version: number, { publish, ...change }: Change) {
  await tx.insert(orgChart).values({ id: ONLY, live: EMPTY, draft: EMPTY }).onConflictDoNothing()
  const [row] = await tx
    .update(orgChart)
    .set({
      ...change,
      ...(publish ? { live: sql`${orgChart.draft}` } : {}),
      version: version + 1,
      updatedAt: new Date(),
    })
    .where(and(eq(orgChart.id, ONLY), eq(orgChart.version, version)))
    .returning()
  if (!row) {
    throw new AppError('conflict', 'Người khác vừa sửa sơ đồ này, hãy tải lại để thấy bản mới')
  }
  return { version: row.version, live: Chart.parse(row.live) }
}
