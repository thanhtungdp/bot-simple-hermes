import type { SharedFile, SharedLink } from '@simple/contracts'
import { shortTime } from '@simple/i18n'
import { Button, Icon, Spinner } from '@simple/ui-web'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { contentUrl } from '../files/file-kind'
import { FileSummary } from '../files/file-tiles'
import { useOpenFile } from '../files/use-open-file'
import { Section } from './section'

const PAGE = 24

/** Tải từng trang, và tải lại từ đầu khi có tin mới trong lúc đang mở. */
function usePages<T>(
  conversationId: string,
  fetchPage: (before: string | undefined) => Promise<{ items: T[] }>,
  cursorOf: (item: T) => string,
  isLast: (page: T[]) => boolean,
) {
  const [items, setItems] = useState<T[]>()
  const [ended, setEnded] = useState(true)
  const [error, setError] = useState<unknown>()
  const seq = useChat(
    (state) => state.conversations.find(({ id }) => id === conversationId)?.lastSeq,
  )
  const load = useCallback(
    async (known: T[]) => {
      const last = known.at(-1)
      try {
        const page = (await fetchPage(last && cursorOf(last))).items
        setItems([...known, ...page])
        setEnded(isLast(page))
        setError(undefined)
      } catch (failure) {
        setError(failure)
      }
    },
    [fetchPage, cursorOf, isLast],
  )
  // Tải lại khi có tin mới
  useEffect(() => void load([]), [load, seq])
  return { items, error, more: ended || !items ? undefined : () => void load(items) }
}

function Pages<T>(props: {
  pages: { items: T[] | undefined; error: unknown; more: (() => void) | undefined }
  empty: string
  children: (items: T[]) => ReactNode
}) {
  const { t } = useLocale()
  const { items, error, more } = props.pages
  if (!items) return error ? <p className="text-danger">{describeError(t, error)}</p> : <Spinner />
  if (items.length === 0) return <p className="text-sm text-muted">{props.empty}</p>
  return (
    <>
      {props.children(items)}
      {more && (
        <Button variant="quiet" className="mt-2 w-full" onClick={more}>
          {t('common.more')}
        </Button>
      )}
    </>
  )
}

const cursorOfFile = ({ file }: SharedFile) => file.id
const cursorOfLink = ({ messageId }: SharedLink) => messageId
const shortPage = (page: unknown[]) => page.length < PAGE
/** Mỗi trang tính theo số tin có link, và một tin có thể có nhiều link. */
const fewMessages = (page: SharedLink[]) => new Set(page.map(cursorOfLink)).size < PAGE

function useFiles(conversationId: string, kind: 'image' | 'file') {
  const fetchPage = useCallback(
    (before?: string) => api.sharedFiles(conversationId, { kind, before, limit: PAGE }),
    [conversationId, kind],
  )
  return usePages(conversationId, fetchPage, cursorOfFile, shortPage)
}

function Images({ conversationId }: { conversationId: string }) {
  const { t } = useLocale()
  const open = useOpenFile()
  return (
    <Pages pages={useFiles(conversationId, 'image')} empty={t('room.noImages')}>
      {(items) => (
        <div className="grid grid-cols-3 gap-1.5">
          {items.map(({ file }) => (
            <button
              key={file.id}
              type="button"
              aria-label={t('files.open', { name: file.name })}
              onClick={() => open(file.id)}
              className="aspect-square overflow-hidden rounded-xl bg-secondary"
            >
              <img
                src={contentUrl(file.id, file.hasPreview ? '?preview=true' : '')}
                alt=""
                loading="lazy"
                decoding="async"
                className="size-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </Pages>
  )
}

function Files({ conversationId }: { conversationId: string }) {
  const { t } = useLocale()
  const open = useOpenFile()
  return (
    <Pages pages={useFiles(conversationId, 'file')} empty={t('room.noFiles')}>
      {(items) => (
        <ul className="-mx-2">
          {items.map(({ file, senderName }) => (
            <li key={file.id}>
              <button
                type="button"
                title={senderName}
                onClick={() => open(file.id)}
                className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 text-left hover:bg-hover"
              >
                <FileSummary file={file} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Pages>
  )
}

const hostOf = (url: string) => (URL.canParse(url) ? new URL(url).host : url)

function Links({ conversationId }: { conversationId: string }) {
  const { t, locale } = useLocale()
  const fetchPage = useCallback(
    (before?: string) => api.sharedLinks(conversationId, { before, limit: PAGE }),
    [conversationId],
  )
  const pages = usePages(conversationId, fetchPage, cursorOfLink, fewMessages)
  return (
    <Pages pages={pages} empty={t('room.noLinks')}>
      {(items) => (
        <ul className="-mx-2">
          {items.map(({ url, messageId, senderName, createdAt }) => (
            <li key={`${messageId}${url}`}>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-14 items-center gap-3 rounded-2xl px-2 hover:bg-hover"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-accent">
                  <Icon name="link" size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{hostOf(url)}</span>
                  <span className="block truncate text-[13px] text-muted">{url}</span>
                  <span className="block truncate text-[13px] text-muted">
                    {senderName} · {shortTime(createdAt, locale)}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Pages>
  )
}

/** Kho ảnh, file và link đã gửi trong cuộc trò chuyện. */
export function SharedSections({ conversationId }: { conversationId: string }) {
  const { t } = useLocale()
  return (
    <>
      <Section title={t('room.images')} icon="image">
        <Images conversationId={conversationId} />
      </Section>
      <Section title={t('room.files')} icon="file">
        <Files conversationId={conversationId} />
      </Section>
      <Section title={t('room.links')} icon="link">
        <Links conversationId={conversationId} />
      </Section>
    </>
  )
}
