import { type BotThread, groupByState, type WorkBot } from './work'

/** Số thread hiện sẵn dưới mỗi bot. Màn hình nhỏ mà hiện nhiều hơn thì bot thứ ba đã khuất. */
const SHOWN = 3

export type WorkRow =
  | { type: 'waiting'; key: string; count: number }
  | { type: 'bot'; key: string; bot: WorkBot; folded: boolean }
  | { type: 'thread'; key: string; thread: BotThread; showBot: boolean }
  /** `rest` là số thread còn giấu, 0 khi đang mở hết. */
  | { type: 'more'; key: string; agentId: string; rest: number }

/** Việc chờ người dùng nằm trên cùng, rồi tới từng bot với các thread còn lại của nó. */
export function workRows(bots: WorkBot[], opened: string[], folded: string[] = []): WorkRow[] {
  const { wait } = groupByState(bots.flatMap(({ threads }) => threads))
  const row = (thread: BotThread, showBot: boolean): WorkRow => ({
    type: 'thread',
    key: `${thread.key}${showBot ? ':wait' : ''}`,
    thread,
    showBot,
  })
  return [
    ...(wait.length > 0
      ? [{ type: 'waiting', key: 'waiting', count: wait.length } satisfies WorkRow]
      : []),
    ...wait.map((thread) => row(thread, true)),
    ...bots.flatMap((bot): WorkRow[] => {
      const agentId = bot.agent.id
      const threads = bot.threads.filter(({ state }) => state !== 'wait')
      // Việc đang chạy hay vừa xong thì không bao giờ bị giấu đi.
      const limit = Math.max(SHOWN, threads.filter(({ state }) => state !== 'old').length)
      const all = opened.includes(agentId)
      const rest = threads.length - limit
      const head: WorkRow = {
        type: 'bot',
        key: `bot:${agentId}`,
        bot,
        folded: folded.includes(agentId),
      }
      if (head.folded) return [head]
      return [
        head,
        ...(all ? threads : threads.slice(0, limit)).map((thread) => row(thread, false)),
        ...(rest > 0
          ? [{ type: 'more', key: `more:${agentId}`, agentId, rest: all ? 0 : rest } as const]
          : []),
      ]
    }),
  ]
}
