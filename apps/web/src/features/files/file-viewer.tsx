import { Dialog } from '@base-ui/react/dialog'
import type { FileInfo } from '@simple/contracts'
import { fileSize } from '@simple/i18n'
import { IconButton, Spinner } from '@simple/ui-web'
import { Component, lazy, type ReactNode, Suspense, useEffect, useMemo, useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { contentUrl, type FileKind, kindOf } from './file-kind'
import { ImageView, MediaView, NoView } from './simple-views'
import { useOpenedFile } from './use-open-file'

const PdfView = lazy(() => import('./pdf-view'))
const SheetView = lazy(() => import('./sheet-view'))
const TextView = lazy(() => import('./text-view'))

const ZOOMS = [1, 1.5, 2, 3, 4]
const ZOOMABLE: FileKind[] = ['image', 'pdf']
/** Bảng tính phải đọc cả file mới xem được, lớn quá thì điện thoại hết bộ nhớ. */
const MAX_SHEET = 30 * 1024 * 1024

/** Các file cùng tin với file đang mở, để lướt qua lại. Tin đã trôi xa thì hỏi máy chủ. */
function useSiblings(conversationId: string, id: string | null): FileInfo[] {
  const messages = useChat((state) => state.messages[conversationId])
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

export function FileViewer({ conversationId }: { conversationId: string }) {
  const { t, locale } = useLocale()
  const { id, show, close } = useOpenedFile()
  const files = useSiblings(conversationId, id)
  const [zoom, setZoom] = useState({ id, step: 0 })
  const index = files.findIndex((file) => file.id === id)
  const file = files[index]
  const kind = file && kindOf(file)
  const step = zoom.id === id ? zoom.step : 0
  const go = (offset: number) => {
    const next = files[index + offset]
    if (next) show(next.id)
  }

  return (
    <Dialog.Root open={Boolean(file)} onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Popup
          className="fixed inset-0 z-40 flex animate-pop flex-col bg-wall pt-[env(safe-area-inset-top)] outline-none"
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft') go(-1)
            if (event.key === 'ArrowRight') go(1)
          }}
        >
          {file && kind && (
            <>
              <header className="flex min-h-16 shrink-0 items-center gap-1 border-b border-line bg-surface px-2">
                <IconButton icon="close" label={t('common.close')} onClick={close} />
                <div className="min-w-0 flex-1 px-1">
                  <Dialog.Title className="truncate font-bold">{file.name}</Dialog.Title>
                  <p className="truncate text-[12px] text-muted">
                    {files.length > 1 && `${index + 1}/${files.length} · `}
                    {fileSize(file.size, locale)}
                  </p>
                </div>
                {ZOOMABLE.includes(kind) && (
                  <>
                    <IconButton
                      icon="zoomOut"
                      label={t('files.zoomOut')}
                      disabled={step === 0}
                      onClick={() => setZoom({ id, step: step - 1 })}
                    />
                    <IconButton
                      icon="zoomIn"
                      label={t('files.zoomIn')}
                      disabled={step === ZOOMS.length - 1}
                      onClick={() => setZoom({ id, step: step + 1 })}
                    />
                  </>
                )}
                <DownloadLink file={file} />
              </header>
              <div className="relative min-h-0 flex-1">
                <ViewerBoundary key={file.id} fallback={<NoView file={file} reason="broken" />}>
                  <Suspense fallback={<Loading />}>
                    <View file={file} kind={kind} zoom={ZOOMS[step] ?? 1} />
                  </Suspense>
                </ViewerBoundary>
              </div>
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
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function View({ file, kind, zoom }: { file: FileInfo; kind: FileKind; zoom: number }) {
  if (kind === 'image') return <ImageView file={file} zoom={zoom} />
  if (kind === 'pdf') return <PdfView file={file} zoom={zoom} />
  if (kind === 'sheet') {
    return file.size > MAX_SHEET ? (
      <NoView file={file} reason="tooBig" />
    ) : (
      <SheetView file={file} />
    )
  }
  if (kind === 'text' || kind === 'markdown') return <TextView file={file} kind={kind} />
  if (kind === 'audio' || kind === 'video') return <MediaView file={file} kind={kind} />
  return <NoView file={file} reason="noViewer" />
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

export function Loading() {
  const { t } = useLocale()
  return (
    <div role="status" className="grid h-full place-items-center text-accent">
      <span className="sr-only">{t('common.loading')}</span>
      <Spinner size={32} />
    </div>
  )
}

class ViewerBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
