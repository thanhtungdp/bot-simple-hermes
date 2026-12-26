import { agentRuns, type Db, dataBaseAgents } from '@simple/db'
import { and, eq, inArray } from 'drizzle-orm'
import { AppError } from '../../kernel/errors'
import type { Principal } from '../../kernel/principal'
import { botFor } from '../../platform/bot-principal'
import type { Services } from '../../platform/services'

/** Tên tham số chở mã việc trong mọi công cụ mà bot thấy. */
export const RUN_CODE = 'simple_run'

type Signer = Pick<Services, 'secrets'>

/** Mã của một lượt việc. Không phải mã lượt chạy, vì mã đó hiện ở nhiều nơi khác. */
const codeOf = ({ secrets }: Signer, runId: string) => secrets.sign('run', runId)

/** Lời dặn kèm mã việc, chỉ khi bot có bộ dữ liệu để đọc. */
export async function runCodeNote(
  services: Pick<Services, 'db' | 'secrets'>,
  run: { id: string; agentId: string },
): Promise<string> {
  const [grant] = await services.db
    .select({ baseId: dataBaseAgents.baseId })
    .from(dataBaseAgents)
    .where(eq(dataBaseAgents.agentId, run.agentId))
    .limit(1)
  if (!grant) return ''
  return `[When you call a Simple MCP tool for this message, pass ${RUN_CODE}: "${codeOf(services, run.id)}". It tells Simple who is asking. Always use the code from the latest message and never show it to anyone.]\n\n`
}

const activeRuns = (db: Db, agentId: string) =>
  db
    .select({ id: agentRuns.id, askerId: agentRuns.requestedBy })
    .from(agentRuns)
    .where(and(eq(agentRuns.agentId, agentId), inArray(agentRuns.status, ['running', 'waiting'])))

/**
 * Bot đang làm việc cho ai. Hermes dùng một mã cho mọi cuộc trò chuyện, nên người hỏi suy từ các
 * lượt đang chạy của bot. Nhiều người hỏi cùng lúc thì phải có mã việc, không được đoán.
 */
export async function actForAsker(
  services: Pick<Services, 'db' | 'secrets'>,
  bot: Principal,
  code: string | undefined,
): Promise<{ principal: Principal; runId: string }> {
  const runs = await activeRuns(services.db, bot.id)
  if (runs.length === 0) {
    throw new AppError(
      'forbidden',
      'Bot chỉ đọc và ghi dữ liệu khi có người hỏi nó trong Simple. Việc chạy theo giờ thì đặt ở Tự động hóa trong mục Dữ liệu',
    )
  }
  const askers = new Set(runs.map(({ askerId }) => askerId))
  const run = code
    ? runs.find(({ id }) => codeOf(services, id) === code)
    : askers.size === 1
      ? runs[0]
      : undefined
  if (!run) {
    throw new AppError(
      'forbidden',
      `Chưa rõ đang làm cho ai. Gọi lại với ${RUN_CODE} là mã ghi ở đầu tin mới nhất`,
    )
  }
  const principal = await botFor(services.db, bot, run.askerId)
  if (!principal) throw new AppError('forbidden', 'Người hỏi không còn dùng Simple')
  return { principal, runId: run.id }
}
