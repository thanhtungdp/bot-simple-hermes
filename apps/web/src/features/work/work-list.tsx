import {
  type BotThread,
  flipBot,
  groupByState,
  setWorkMode,
  type WorkBot,
  workMode,
} from '@simple/chat-core'
import { searchKey } from '@simple/i18n'
import { BotFace, cx, Icon, IconButton } from '@simple/ui-web'
import { useState } from 'react'
import { Link } from 'react-router'
import { useStore } from 'zustand'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { spotPath } from './panes'
import { Segments } from './segments'
import { INDENT, StateMark, ThreadRow } from './thread-row'
import { useBots } from './use-bots'
import { useNewThread } from './use-new-thread'

/** Số thread hiện sẵn dưới mỗi bot hay mỗi nhóm. */
const SHOWN = 5

function Threads({ threads, showBot }: { threads: BotThread[]; showBot: boolean }) {
  const { t } = useLocale()
  const [all, setAll] = useState(false)
  // Việc đang chờ hay đang chạy thì không bao giờ bị giấu đi.
  const busy = threads.filter(({ state }) => state !== 'old').length
  const limit = Math.max(SHOWN, busy)
  const rest = threads.length - limit
  return (
    <ul className="flex flex-col gap-0.5">
      {(all ? threads : threads.slice(0, limit)).map((thread) => (
        <ThreadRow key={thread.key} thread={thread} showBot={showBot} />
      ))}
      {rest > 0 && (
        <li>
          <button
            type="button"
            onClick={() => setAll(!all)}
            className={`min-h-9 w-full rounded-xl pr-3 text-left text-[13px] text-muted hover:bg-hover ${showBot ? 'pl-3' : INDENT}`}
          >
            {all ? t('work.less') : t('work.more', { count: rest })}
          </button>
        </li>
      )}
    </ul>
  )
}

/** `open` là đang tìm: luôn mở ra để thấy kết quả. */
function BotSection({ bot, open }: { bot: WorkBot; open: boolean }) {
  const { t } = useLocale()
  const canWrite = useMe().permissions.includes('chat.write')
  const start = useNewThread()
  const { agent, conversation, threads } = bot
  const folded = useStore(workMode, (mode) => mode.folded.includes(agent.id)) && !open
  return (
    <section aria-label={agent.name} className="pt-2">
      <div className="flex items-center gap-1 pr-1 pl-1">
        <h2 className="min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={!folded}
            aria-label={t(folded ? 'work.unfold' : 'work.fold', { name: agent.name })}
            onClick={() => flipBot(agent.id)}
            className="flex min-h-10 w-full items-center gap-1.5 rounded-xl pr-2 text-left hover:bg-hover max-[599px]:min-h-11"
          >
            <span className={cx('text-muted transition-transform', folded && '-rotate-90')}>
              <Icon name="chevronDown" size={14} />
            </span>
            <BotFace color={agent.color} shape={agent.shape} avatar={agent.avatar} size={26} />
            <span className="min-w-0 flex-1 truncate font-semibold">{agent.name}</span>
            {/* Thu gọn rồi vẫn phải thấy bot nào đang chờ mình. */}
            {folded && threads[0] && <StateMark state={threads[0].state} />}
          </button>
        </h2>
        {canWrite && (
          <IconButton
            icon="plus"
            label={t('work.newThreadWith', { name: agent.name })}
            onClick={() => void start(conversation?.id, agent.id)}
            className="size-9! max-[599px]:size-11! [&>svg]:size-4.5"
          />
        )}
      </div>
      {!folded && <Threads threads={threads} showBot={false} />}
    </section>
  )
}

function StateSection({
  state,
  threads,
}: {
  state: 'wait' | 'run' | 'done' | 'old'
  threads: BotThread[]
}) {
  const { t } = useLocale()
  if (threads.length === 0) return null
  return (
    <section className="pt-2">
      <h2 className="px-3 py-1.5 text-[13px] font-semibold text-muted">{t(`work.${state}`)}</h2>
      <Threads threads={threads} showBot />
    </section>
  )
}

/** Danh sách của chế độ làm việc: thread nằm dưới từng bot, hoặc gom theo trạng thái. */
export function WorkList() {
  const { t } = useLocale()
  const ready = useChat((state) => state.ready)
  const search = useChat((state) => searchKey(state.search.trim()))
  const byState = useStore(workMode, (mode) => mode.byState)
  const bots = useBots()
  const found = bots.flatMap((bot) => {
    if (searchKey(bot.agent.name).includes(search)) return [bot]
    const threads = bot.threads.filter(({ title }) => searchKey(title).includes(search))
    return threads.length > 0 ? [{ ...bot, threads }] : []
  })
  const all = found.flatMap(({ threads }) => threads)
  const groups = groupByState(all)
  const [next] = groups.wait
  return (
    <>
      {next && (
        <Link
          to={spotPath({
            conversationId: next.conversation.id,
            topicId: next.topicId,
            fresh: false,
          })}
          className="mx-1 mb-1 flex min-h-11 items-center gap-2 rounded-2xl bg-secondary px-3 text-sm font-semibold text-accent hover:brightness-97"
        >
          <Icon name="bell" size={18} />
          <span className="min-w-0 flex-1 truncate">
            {t('work.waiting', { count: groups.wait.length })}
          </span>
          <Icon name="next" size={16} />
        </Link>
      )}
      <Segments
        label={t('work.group')}
        className="mx-1"
        options={[
          { value: 'bot', label: t('work.byBot') },
          { value: 'state', label: t('work.byState') },
        ]}
        value={byState ? 'state' : 'bot'}
        onChange={(value) => setWorkMode({ byState: value === 'state' })}
      />
      {byState
        ? (['wait', 'run', 'done', 'old'] as const).map((state) => (
            <StateSection key={state} state={state} threads={groups[state]} />
          ))
        : found.map((bot) => <BotSection key={bot.agent.id} bot={bot} open={search !== ''} />)}
      {ready && !search && all.length === 0 && bots.length > 0 && (
        <p className="px-4 py-6 text-center text-sm text-muted">{t('work.none')}</p>
      )}
    </>
  )
}
