import { contentUrl, type GalleryItem, kindOf } from '@simple/chat-core'
import type { SharedFile, SharedLink } from '@simple/contracts'
import { shortTime } from '@simple/i18n'
import { Icon } from '@simple/ui-web'
import { Link } from 'react-router'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { messagePath } from '../../lib/paths'
import { FileSummary } from '../files/file-tiles'
import { useOpenFile } from '../files/use-open-file'

export function ImageCell({ item, among }: { item: SharedFile; among: GalleryItem[] }) {
  const { t } = useLocale()
  const open = useOpenFile()
  const { file } = item
  return (
    <button
      type="button"
      aria-label={t('files.open', { name: file.name })}
      title={`${item.senderName} · ${file.name}`}
      onClick={() => open(file.id, among)}
      className="relative aspect-square overflow-hidden rounded-xl bg-secondary"
    >
      {kindOf(file) === 'video' ? (
        <>
          {/* Lấy một khung hình đầu làm ảnh đại diện. */}
          <video
            src={`${contentUrl(file.id)}#t=0.1`}
            preload="metadata"
            muted
            playsInline
            tabIndex={-1}
            className="pointer-events-none size-full object-cover"
          />
          <span className="absolute inset-0 m-auto grid size-9 place-items-center rounded-full bg-surface/85 text-ink">
            <Icon name="play" size={18} />
          </span>
        </>
      ) : (
        <img
          src={contentUrl(file.id, file.hasPreview ? '?preview=true' : '')}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
        />
      )}
    </button>
  )
}

/** Mở lại đúng tin đã gửi mục này. */
function ToMessage({ item }: { item: SharedFile | SharedLink }) {
  const { t } = useLocale()
  return (
    <Link
      to={messagePath(item)}
      aria-label={t('storage.message')}
      title={t('storage.message')}
      className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:text-accent"
    >
      <Icon name="chat" size={18} />
    </Link>
  )
}

/** Ai gửi, lúc nào, và ở đâu khi đang xem kho chung. */
function useNote({ senderName, createdAt, conversationId }: SharedFile | SharedLink, all: boolean) {
  const { locale } = useLocale()
  const room = useChat((state) =>
    all ? state.conversations.find(({ id }) => id === conversationId)?.title : undefined,
  )
  const place = room && room !== senderName ? [room] : []
  return [senderName, ...place, shortTime(createdAt, locale)].join(' · ')
}

const ROW = 'flex h-full items-center rounded-2xl hover:bg-hover'
const MAIN = 'flex min-h-14 min-w-0 flex-1 items-center gap-3 px-2 py-1 text-left'

export function FileRow({
  item,
  among,
  all = false,
}: {
  item: SharedFile
  among: GalleryItem[]
  all?: boolean
}) {
  const { t } = useLocale()
  const open = useOpenFile()
  const note = useNote(item, all)
  return (
    <div className={ROW}>
      <button
        type="button"
        aria-label={t('files.open', { name: item.file.name })}
        onClick={() => open(item.file.id, among)}
        className={MAIN}
      >
        <FileSummary file={item.file} note={note} />
      </button>
      <ToMessage item={item} />
    </div>
  )
}

const hostOf = (url: string) => (URL.canParse(url) ? new URL(url).host : url)

export function LinkRow({ item, all = false }: { item: SharedLink; all?: boolean }) {
  const note = useNote(item, all)
  return (
    <div className={ROW}>
      <a href={item.url} target="_blank" rel="noopener noreferrer" className={MAIN}>
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-accent">
          <Icon name="link" size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{hostOf(item.url)}</span>
          <span className="block truncate text-[13px] text-muted">{item.url}</span>
          <span className="block truncate text-[13px] text-muted">{note}</span>
        </span>
      </a>
      <ToMessage item={item} />
    </div>
  )
}
