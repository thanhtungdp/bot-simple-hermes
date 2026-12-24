import type { Message } from '@simple/contracts'
import { findMatches, previewOf, shortTime, snippetOf } from '@simple/i18n'
import { Button, Spinner } from '@simple/ui-web'
import { type ReactNode, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { api, NetworkError } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { ConversationFace } from './conversation-face'

const PAGE = 30
/** Chờ người dùng ngừng gõ rồi mới hỏi máy chủ. */
const TYPING_MS = 250

interface Results {
  query: string
  items: Message[]
  hasMore: boolean
  error: unknown
}

function useResults(query: string) {
  const [results, setResults] = useState<Results>()
  useEffect(() => {
    let stale = false
    const timer = setTimeout(async () => {
      try {
        const { items } = await api.search(query)
        if (!stale) setResults({ query, items, hasMore: items.length === PAGE, error: null })
      } catch (error) {
        if (!stale) setResults({ query, items: [], hasMore: false, error })
      }
    }, TYPING_MS)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [query])

  const more = async () => {
    if (!results) return
    const { items } = await api.search(query, results.items.at(-1)?.id)
    // Trong lúc chờ, người dùng có thể đã gõ từ khác.
    setResults((now) =>
      now === results
        ? { ...results, items: [...results.items, ...items], hasMore: items.length === PAGE }
        : now,
    )
  }
  return { results, more }
}

function Highlighted({ text, query }: { text: string; query: string }) {
  const parts: ReactNode[] = []
  let from = 0
  for (const [start, end] of findMatches(text, query)) {
    parts.push(
      text.slice(from, start),
      <mark key={start} className="bg-transparent font-bold text-accent">
        {text.slice(start, end)}
      </mark>,
    )
    from = end
  }
  return [...parts, text.slice(from)]
}

const pathOf = ({ conversationId, threadId, seq }: Message) =>
  `/c/${conversationId}${threadId ? `/t/${threadId}` : ''}?at=${seq}`

function ResultRow({ message, query }: { message: Message; query: string }) {
  const { t, locale } = useLocale()
  const room = useChat((state) =>
    state.conversations.find(({ id }) => id === message.conversationId),
  )
  if (!room) return null
  const byName = message.files.find(({ name }) => findMatches(name, query).length > 0)
  const text = findMatches(message.text, query).length > 0 ? message.text : byName?.name
  const line = snippetOf(previewOf({ text: text ?? message.text, files: message.files }, t), query)
  return (
    <Link
      to={pathOf(message)}
      className="flex min-h-18 items-center gap-3 rounded-2xl px-3 py-2 hover:bg-hover"
    >
      <ConversationFace conversation={room} size={36} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-semibold">
            {message.sender.name}
            {room.kind === 'channel' && (
              <span className="font-normal text-muted"> · {room.title}</span>
            )}
          </span>
          <time dateTime={message.createdAt} className="shrink-0 text-[12px] text-muted">
            {shortTime(message.createdAt, locale)}
          </time>
        </span>
        <span className="line-clamp-2 text-sm text-muted wrap-anywhere">
          <Highlighted text={line} query={query} />
        </span>
      </span>
    </Link>
  )
}

/** Tin nhắn khớp với chữ đang tìm, nằm dưới các bot và kênh khớp tên. */
export function MessageResults({ query, alone }: { query: string; alone: boolean }) {
  const { t } = useLocale()
  const { results, more } = useResults(query)
  const [loading, setLoading] = useState(false)
  const { items = [], hasMore, error } = results ?? {}
  const showMore = async () => {
    setLoading(true)
    await more().catch(() => {})
    setLoading(false)
  }
  return (
    <section aria-label={t('search.messages')} aria-busy={results?.query !== query}>
      <h2 className="flex items-center gap-2 px-3 pt-4 pb-1 text-sm font-semibold text-muted">
        {t('search.messages')}
        {results?.query !== query && <Spinner size={14} />}
      </h2>
      {items.map((message) => (
        <ResultRow key={message.id} message={message} query={query} />
      ))}
      {hasMore && (
        <Button variant="quiet" className="w-full" loading={loading} onClick={showMore}>
          {t('search.more')}
        </Button>
      )}
      {results && items.length === 0 && (
        <p role="status" className="px-3 py-2 text-sm text-muted">
          {error instanceof NetworkError
            ? t('search.offline')
            : error
              ? describeError(t, error)
              : t(alone ? 'chat.noResult' : 'search.none')}
        </p>
      )}
    </section>
  )
}
