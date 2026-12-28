import { BOT_COLORS } from '@simple/brand'
import {
  activeRun,
  describeError,
  runLabel,
  setWorkMode,
  unreadOf,
  workMode,
} from '@simple/chat-core'
import type { Agent } from '@simple/contracts'
import { previewOf, searchKey, shortTime } from '@simple/i18n'
import { BotFace, Button, cx, Icon, IconButton, type IconName, toast } from '@simple/ui-web'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router'
import { useStore } from 'zustand'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { MyFace } from '../../app/my-face'
import { usePreview } from '../../app/preview'
import { useMe } from '../../app/session'
import { placePath } from '../../lib/paths'
import { CreateChannelDialog } from '../channels/create-channel-dialog'
import { PushInvite } from '../notifications/push-invite'
import { NewChatDialog } from '../people/new-chat-dialog'
import { PersonRow } from '../people/person-row'
import { Segments } from '../work/segments'
import { WorkList } from '../work/work-list'
import { Dots } from './activity-line'
import { ConversationFace } from './conversation-face'
import { MessageResults } from './message-results'
import { useActivity } from './use-activity'

/** Ngắn hơn mức này thì gần như tin nào cũng khớp. */
const MIN_SEARCH = 2
const rowClass = 'flex min-h-18 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left'

function Mark({ icon, label }: { icon: IconName; label: string }) {
  return (
    <span role="img" aria-label={label} className="shrink-0 text-muted">
      <Icon name={icon} size={13} />
    </span>
  )
}

function ConversationRow({ id }: { id: string }) {
  const { t, locale } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const navigate = useNavigate()
  const { id: current } = useParams()
  const item = useChat((state) => state.conversations.find((c) => c.id === id))
  const run = useChat((state) => activeRun(state.runs[id]))
  const activity = useActivity({ conversationId: id })
  const draft = useChat((state) => state.drafts[id])
  if (!item) return null
  const last = item.lastMessage
  const isChannel = item.kind === 'channel'
  const sender =
    last?.sender.id === me.id
      ? `${t('chat.you')}: `
      : isChannel && last
        ? `${last.sender.name}: `
        : ''
  const subtitle = isChannel
    ? t('channel.size', { people: item.memberCount, bots: item.agents.length })
    : (item.agent?.role ?? t('person.direct'))
  const lastText = last && (last.erased ? t('message.erased') : sender + previewOf(last, t))
  const preview = lastText ?? subtitle
  const unread = unreadOf(item)
  return (
    <NavLink
      to={`/c/${id}`}
      onClick={(event) => {
        // Mở lại đúng topic và luồng đang xem dở. Bấm vào chỗ đang mở sẵn thì về luồng chính.
        const plain = !event.metaKey && !event.ctrlKey && !event.shiftKey
        if (!plain || current === id) return
        event.preventDefault()
        navigate(placePath(engine.trail.placeOf(id)))
      }}
      className={({ isActive }) => cx(rowClass, isActive ? 'row-selected' : 'hover:bg-hover')}
    >
      <ConversationFace conversation={item} run={run} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1">
            <span className="truncate font-semibold">{item.title}</span>
            {item.pinned && <Mark icon="pin" label={t('room.pinned')} />}
            {item.muted && <Mark icon="bellOff" label={t('room.muted')} />}
          </span>
          {last && (
            <time dateTime={last.createdAt} className="shrink-0 text-[12px] text-muted">
              {shortTime(last.createdAt, locale)}
            </time>
          )}
        </span>
        <span className="flex items-center justify-between gap-2">
          {activity ? (
            <span className="flex min-w-0 items-center text-sm font-semibold text-accent">
              <span className="truncate">{activity}</span>
              <Dots />
            </span>
          ) : (
            <span className="truncate text-sm text-muted">
              {run && !isChannel ? t(runLabel(run)) : draft || preview}
            </span>
          )}
          {unread > 0 && (
            <span
              className={cx(
                'min-w-5 shrink-0 rounded-full px-1.5 text-center text-[12px] font-bold',
                item.muted ? 'bg-secondary text-muted' : 'bg-accent text-on-accent',
              )}
            >
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </span>
      </span>
    </NavLink>
  )
}

function AgentRow({ agent }: { agent: Agent }) {
  const { t } = useLocale()
  const engine = useEngine()
  const navigate = useNavigate()
  const open = async () => {
    try {
      navigate(`/c/${await engine.openAgent(agent.id)}`)
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  return (
    <button type="button" onClick={open} className={cx(rowClass, 'hover:bg-hover')}>
      <BotFace color={agent.color} shape={agent.shape} avatar={agent.avatar} mood="sleep" />
      <span className="min-w-0">
        <span className="block truncate font-semibold">{agent.name}</span>
        <span className="block truncate text-sm text-muted">{agent.role}</span>
      </span>
    </button>
  )
}

function NoBots() {
  const { t } = useLocale()
  const canManage = useMe().permissions.includes('agents.manage')
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <BotFace color={BOT_COLORS[4]} shape="round" mood="sleep" size={72} />
      <p className="font-semibold">{t('chat.noBots')}</p>
      {canManage && (
        <>
          <p className="text-sm text-muted">{t('chat.noBotsHint')}</p>
          <Link to="/settings/agents">
            <Button tabIndex={-1} icon="connect">
              {t('chat.connectBot')}
            </Button>
          </Link>
        </>
      )}
    </div>
  )
}

export function ConversationList() {
  const { t } = useLocale()
  const engine = useEngine()
  const search = useChat((state) => state.search)
  // Điện thoại đóng danh sách khi mở một cuộc trò chuyện, quay lại thì đứng đúng chỗ cũ.
  const rows = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (rows.current) rows.current.scrollTop = engine.trail.scrollOf('list')
  }, [engine])
  const me = useMe()
  const people = useChat((state) => state.people)
  const [creating, setCreating] = useState<'chat' | 'channel'>()
  const conversations = useChat((state) => state.conversations)
  const allAgents = useChat((state) => state.agents)
  const { preview } = usePreview()
  const canCreate = me.permissions.includes('channels.create')
  const agents = useMemo(
    () => allAgents.filter(({ id }) => !preview || preview.agentIds.includes(id)),
    [allAgents, preview],
  )
  const ready = useChat((state) => state.ready)

  const { rooms, others, colleagues } = useMemo(() => {
    const key = searchKey(search.trim())
    const opened = new Set(conversations.map((item) => item.agent?.id ?? item.peer?.id))
    return {
      rooms: conversations
        .filter((item) => searchKey(item.title).includes(key))
        // Người khác mới mở mà chưa nhắn gì thì chưa cần thấy.
        .filter((item) => !item.peer || item.lastSeq > 0 || item.createdBy === me.id)
        .filter(({ agent }) => !preview || !agent || preview.agentIds.includes(agent.id))
        .toSorted((a, b) => Number(b.pinned) - Number(a.pinned)),
      others: agents.filter(
        (item) => item.enabled && !opened.has(item.id) && searchKey(item.name).includes(key),
      ),
      // Danh bạ có thể rất dài, nên chỉ hiện khi đang tìm.
      colleagues: key
        ? Object.values(people).filter(
            ({ id, name }) => id !== me.id && !opened.has(id) && searchKey(name).includes(key),
          )
        : [],
    }
  }, [conversations, agents, people, search, preview, me.id])

  const working = useStore(workMode, ({ on }) => on)
  const found = rooms.length + others.length + colleagues.length
  const empty = ready && conversations.length + agents.length === 0
  return (
    <section
      aria-label={t('chat.list')}
      className="pane flex h-full min-w-0 flex-col overflow-hidden border-line sm:border-r"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-3 pr-3 pb-2 pl-4 min-[1180px]:min-h-16 sm:pl-5">
        {/* Màn hình rộng thì ảnh này nằm ở góc trái dưới. */}
        <Link
          to="/settings/profile"
          state={{ fromList: true }}
          aria-label={t('settings.profile')}
          className="min-[600px]:hidden"
        >
          <MyFace size={36} />
        </Link>
        <h1 className="flex-1 text-2xl font-bold">{t('nav.chat')}</h1>
        {!empty && (
          <Segments
            label={t('work.mode')}
            className="max-[1179px]:min-[600px]:order-last max-[1179px]:min-[600px]:mr-1 max-[1179px]:min-[600px]:-ml-1 max-[1179px]:min-[600px]:w-full"
            options={[
              { value: 'chat', label: t('work.chat') },
              { value: 'work', label: t('work.work') },
            ]}
            value={working ? 'work' : 'chat'}
            onChange={(value) => setWorkMode({ on: value === 'work' })}
          />
        )}
        {!working && (
          <IconButton icon="plus" label={t('chat.new')} onClick={() => setCreating('chat')} />
        )}
      </div>
      <label className="mx-3 mb-2 flex min-h-11 items-center gap-2 rounded-full bg-secondary px-4 text-muted focus-within:outline-2 focus-within:outline-accent">
        <Icon name="search" size={18} />
        <input
          type="search"
          value={search}
          onChange={(event) => engine.setSearch(event.target.value)}
          placeholder={t('chat.search')}
          aria-label={t('chat.search')}
          className="min-w-0 flex-1 bg-transparent text-ink outline-none"
        />
      </label>
      {conversations.length > 0 && !search && <PushInvite />}
      <div
        ref={rows}
        onScroll={(event) => engine.trail.keepScroll('list', event.currentTarget.scrollTop)}
        className="min-h-0 flex-1 overflow-y-auto px-2 pb-4"
      >
        {working ? (
          <WorkList />
        ) : (
          <>
            {rooms.map((item) => (
              <ConversationRow key={item.id} id={item.id} />
            ))}
            {others.map((agent) => (
              <AgentRow key={agent.id} agent={agent} />
            ))}
            {colleagues.map((person) => (
              <PersonRow key={person.id} person={person} />
            ))}
          </>
        )}
        {empty && <NoBots />}
        {search.trim().length >= MIN_SEARCH ? (
          <MessageResults query={search.trim()} alone={!working && found === 0} />
        ) : (
          !working &&
          !empty &&
          ready &&
          found === 0 && <p className="px-4 py-8 text-center text-muted">{t('chat.noResult')}</p>
        )}
      </div>
      {creating === 'chat' && (
        <NewChatDialog
          onClose={() => setCreating(undefined)}
          onCreateChannel={canCreate ? () => setCreating('channel') : undefined}
        />
      )}
      {creating === 'channel' && <CreateChannelDialog onClose={() => setCreating(undefined)} />}
    </section>
  )
}
