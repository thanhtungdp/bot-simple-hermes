import { Dialog } from '@base-ui/react/dialog'
import { api, contentUrl, type FileKind, gallery, kindOf, lookOf } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { fileSize } from '@simple/i18n'
import { FileIcon, IconButton } from '@simple/ui-web'
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useStore } from 'zustand'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { messagePath } from '../../lib/paths'
import { ForwardDialog } from '../forward/forward-dialog'
import { FileView } from './file-view'
import { useOpenedFile } from './use-open-file'
import type { Zoomer } from './zoom'

const ZOOM_STEP = 1.5
const ZOOMABLE: FileKind[] = ['image', 'pdf']

/** Các file cùng tin với file đang mở, để lướt qua lại. Tin đã trôi xa thì hỏi máy chủ. */
function useSiblings(conversationId: string | undefined, id: string | null): FileInfo[] {
  const messages = useChat((state) => state.messages[conversationId ?? ''])
  const [fetched, setFetched] = useState<FileInfo>()
  const local = useMemo(
    () => messages?.find(({ files }) => files.some((file) => file.id === id))?.files,
    [messages, id],
  )
  useEffect(() => {
    if (!id || local) return
    let gone = false
    void api.file(id).then(
      (file) => !gone && setFetched(file),
      () => {},
    )
    return () => {
      gone = true
    }
  }, [id, local])
  return local ?? (fetched && fetched.id === id ? [fetched] : [])
}

export function FileViewer({
  conversationId,
  docked = false,
}: {
  conversationId?: string
  /** Nằm ở cột bên phải thay vì che cả màn hình, để vừa xem vừa nhắn tiếp. */
  docked?: boolean
}) {
  const { t, locale } = useLocale()
  const { id, show, close } = useOpenedFile()
  const opened = useStore(gallery, ({ items }) => items)
  const place = opened.find((item) => item.file.id === id)
  const loose = useStore(gallery, (state) => state.loose)
  const known = place ? opened.map((item) => item.file) : loose
  const listed = known.some((item) => item.id === id)
  const near = useSiblings(conversationId, listed ? null : id)
  const files = listed ? known : near
  const navigate = useNavigate()
  const zoomer = useRef<Zoomer>(null)
  const [zoom, setZoom] = useState({ id, scale: 1 })
  const canWrite = useMe().permissions.includes('chat.write')
  const [forwarding, setForwarding] = useState(false)
  // Cột bên phải hẹp, nên có nút mở ra toàn màn hình cho file đang xem.
  const [full, setFull] = useState<string | null>(null)
  const beside = docked && full !== id
  const index = files.findIndex((file) => file.id === id)
  const file = files[index]
  const kind = file && kindOf(file)
  const scale = zoom.id === id ? zoom.scale : 1
  const go = (offset: number) => {
    const next = files[index + offset]
    if (next) show(next.id)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (forwarding) return
    if (event.key === 'ArrowLeft') go(-1)
    if (event.key === 'ArrowRight') go(1)
    if (event.ctrlKey || event.metaKey) return
    if (event.key === '+' || event.key === '=') zoomer.current?.by(ZOOM_STEP)
    if (event.key === '-') zoomer.current?.by(1 / ZOOM_STEP)
    if (event.key === '0') zoomer.current?.reset()
  }
  const body = file && kind && (
    <>
      <header className="flex min-h-16 shrink-0 items-center gap-1 border-b border-line bg-surface px-2">
        <IconButton icon="close" label={t('common.close')} onClick={close} />
        <FileIcon {...lookOf(file)} size={34} />
        <div className="min-w-0 flex-1 px-1">
          {beside ? (
            <h2 className="truncate font-bold">{file.name}</h2>
          ) : (
            <Dialog.Title className="truncate font-bold">{file.name}</Dialog.Title>
          )}
          <p className="truncate text-[12px] text-muted">
            {!place && files.length > 1 && `${index + 1}/${files.length} · `}
            {fileSize(file.size, locale)}
          </p>
        </div>
        {ZOOMABLE.includes(kind) && !beside && (
          <>
            <IconButton
              icon="zoomOut"
              label={t('files.zoomOut')}
              onClick={() => zoomer.current?.by(1 / ZOOM_STEP)}
            />
            <button
              type="button"
              title={t('files.zoomFit')}
              aria-label={t('files.zoomFit')}
              onClick={() => zoomer.current?.reset()}
              className="min-h-11 w-13 rounded-full text-center text-sm font-semibold tabular-nums hover:bg-hover max-[420px]:hidden"
            >
              {Math.round(scale * 100)}%
            </button>
            <IconButton
              icon="zoomIn"
              label={t('files.zoomIn')}
              onClick={() => zoomer.current?.by(ZOOM_STEP)}
            />
          </>
        )}
        {place && !beside && (
          <IconButton
            icon="chat"
            label={t('storage.message')}
            onClick={() => navigate(messagePath(place), { replace: true })}
          />
        )}
        {canWrite && (
          <IconButton
            icon="forward"
            label={t('message.forward')}
            onClick={() => setForwarding(true)}
          />
        )}
        <DownloadLink file={file} />
        {beside && (
          <IconButton icon="expand" label={t('work.expandFile')} onClick={() => setFull(file.id)} />
        )}
      </header>
      <div className="relative min-h-0 flex-1">
        <FileView
          key={file.id}
          file={file}
          kind={kind}
          zoomer={zoomer}
          onZoom={(next) => setZoom({ id, scale: next })}
        />
      </div>
      {forwarding && (
        <ForwardDialog
          source={{
            kind: 'file',
            id: file.id,
            conversationId: place?.conversationId ?? conversationId,
          }}
          onClose={() => setForwarding(false)}
        />
      )}
      {files.length > 1 && (
        <footer className="flex shrink-0 justify-center gap-6 border-t border-line bg-surface pt-1 pb-[calc(4px+env(safe-area-inset-bottom))]">
          <IconButton
            icon="back"
            label={t('files.previous')}
            disabled={index === 0}
            onClick={() => go(-1)}
          />
          <IconButton
            icon="next"
            label={t('files.next')}
            disabled={index === files.length - 1}
            onClick={() => go(1)}
          />
        </footer>
      )}
    </>
  )
  if (beside) {
    return (
      body && (
        <aside
          aria-label={file.name}
          className="divider-l flex h-full w-107 shrink-0 flex-col bg-surface"
        >
          {body}
        </aside>
      )
    )
  }
  return (
    <Dialog.Root open={Boolean(file)} onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Popup
          className="fixed inset-0 z-40 flex animate-pop flex-col wall pt-[env(safe-area-inset-top)] outline-none"
          onKeyDown={onKeyDown}
        >
          {body}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function DownloadLink({ file }: { file: FileInfo }) {
  const { t } = useLocale()
  return (
    <IconButton
      icon="download"
      label={t('common.download')}
      onClick={() => location.assign(contentUrl(file.id, '?download=true'))}
    />
  )
}
