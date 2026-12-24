import type { SharedFile, SharedLink } from '@simple/contracts'
import { shortTime } from '@simple/i18n'
import { Icon } from '@simple/ui-web'
import { Link } from 'react-router'
import { useLocale } from '../../app/locale'
import { messagePath } from '../../lib/paths'
import { contentUrl, kindOf } from '../files/file-kind'
import { FileSummary } from '../files/file-tiles'
import { useOpenFile } from '../files/use-open-file'

export function ImageGrid({ items }: { items: SharedFile[] }) {
  const { t } = useLocale()
  const open = useOpenFile()
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {items.map(({ file }) => (
        <button
          key={file.id}
          type="button"
          aria-label={t('files.open', { name: file.name })}
          onClick={() => open(file.id)}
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
      ))}
    </div>
  )
}

type Source = { conversationId: string }

/** Mở lại đúng tin đã gửi mục này. */
function ToMessage({ item, conversationId }: Source & { item: Omit<SharedLink, 'url'> }) {
  const { t } = useLocale()
  return (
    <Link
      to={messagePath({ ...item, conversationId })}
      aria-label={t('storage.message')}
      title={t('storage.message')}
      className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:text-accent"
    >
      <Icon name="chat" size={18} />
    </Link>
  )
}

const ROW = 'flex items-center rounded-2xl hover:bg-hover'
const MAIN = 'flex min-h-14 min-w-0 flex-1 items-center gap-3 px-2 py-1 text-left'

export function FileList({ items, conversationId }: Source & { items: SharedFile[] }) {
  const { t, locale } = useLocale()
  const open = useOpenFile()
  return (
    <ul className="-mx-2">
      {items.map((item) => (
        <li key={item.file.id} className={ROW}>
          <button
            type="button"
            aria-label={t('files.open', { name: item.file.name })}
            onClick={() => open(item.file.id)}
            className={MAIN}
          >
            <FileSummary
              file={item.file}
              note={`${item.senderName} · ${shortTime(item.createdAt, locale)}`}
            />
          </button>
          <ToMessage item={item} conversationId={conversationId} />
        </li>
      ))}
    </ul>
  )
}

const hostOf = (url: string) => (URL.canParse(url) ? new URL(url).host : url)

export function LinkList({ items, conversationId }: Source & { items: SharedLink[] }) {
  const { locale } = useLocale()
  return (
    <ul className="-mx-2">
      {items.map((item) => (
        <li key={`${item.messageId}${item.url}`} className={ROW}>
          <a href={item.url} target="_blank" rel="noopener noreferrer" className={MAIN}>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-accent">
              <Icon name="link" size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{hostOf(item.url)}</span>
              <span className="block truncate text-[13px] text-muted">{item.url}</span>
              <span className="block truncate text-[13px] text-muted">
                {item.senderName} · {shortTime(item.createdAt, locale)}
              </span>
            </span>
          </a>
          <ToMessage item={item} conversationId={conversationId} />
        </li>
      ))}
    </ul>
  )
}
