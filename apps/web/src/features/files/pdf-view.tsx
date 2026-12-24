import type { FileInfo } from '@simple/contracts'
import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocale } from '../../app/locale'
import { contentUrl } from './file-kind'
import { Loading } from './file-viewer'
import { useLoaded } from './use-loaded'

GlobalWorkerOptions.workerSrc = workerUrl

/** Bảng mã, phông chuẩn và bộ giải mã ảnh, được `vite.config.ts` chép kèm bản build. */
const ASSETS = import.meta.env.DEV ? '/node_modules/pdfjs-dist' : '/assets/pdf'
const MAX_WIDTH = 900
/** Vượt mức này thì Safari trên iPhone vẽ ra trang trắng. */
const MAX_PIXELS = 16_000_000

async function openPdf(file: FileInfo, signal: AbortSignal) {
  const task = getDocument({
    url: contentUrl(file.id),
    cMapUrl: `${ASSETS}/cmaps/`,
    standardFontDataUrl: `${ASSETS}/standard_fonts/`,
    wasmUrl: `${ASSETS}/wasm/`,
    // Chỉ tải phần đang xem, nên file vài trăm trang vẫn mở nhanh.
    disableAutoFetch: true,
    disableStream: true,
  })
  signal.addEventListener('abort', () => void task.destroy())
  const pdf = await task.promise
  const { width, height } = (await pdf.getPage(1)).getViewport({ scale: 1 })
  return { pdf, ratio: width / height }
}

export default function PdfView({ file, zoom }: { file: FileInfo; zoom: number }) {
  const opened = useLoaded(file.id, (signal) => openPdf(file, signal))
  const box = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(0)
  const ready = opened !== undefined

  // Đo lại khi khung vừa hiện ra
  useLayoutEffect(() => {
    if (!box.current) return
    const observer = new ResizeObserver(([entry]) => setRoom(entry?.contentRect.width ?? 0))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [ready])

  if (!opened) return <Loading />
  const width = Math.min(room, MAX_WIDTH) * zoom
  return (
    <div className="h-full overflow-auto p-3">
      <div ref={box} />
      {width > 0 &&
        Array.from({ length: opened.pdf.numPages }, (_, index) => (
          <Page
            key={`${file.id}-${index + 1}`}
            pdf={opened.pdf}
            number={index + 1}
            width={width}
            ratio={opened.ratio}
          />
        ))}
    </div>
  )
}

function Page(props: { pdf: PDFDocumentProxy; number: number; width: number; ratio: number }) {
  const { pdf, number, width } = props
  const { t } = useLocale()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [near, setNear] = useState(false)
  const [ratio, setRatio] = useState(props.ratio)

  useEffect(() => {
    if (!canvas.current) return
    const observer = new IntersectionObserver(
      ([entry]) => setNear(entry?.isIntersecting ?? false),
      { rootMargin: '100% 0px' },
    )
    observer.observe(canvas.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const target = canvas.current
    if (!target) return
    if (!near) {
      // Trả lại bộ nhớ của trang đã cuộn qua xa.
      target.width = 0
      return
    }
    let cancel = () => {}
    let gone = false
    const draw = async () => {
      const page = await pdf.getPage(number)
      if (gone) return
      const base = page.getViewport({ scale: 1 })
      setRatio(base.width / base.height)
      const sharp = (width * Math.min(devicePixelRatio, 2)) / base.width
      const limit = Math.sqrt(MAX_PIXELS / (base.width * base.height))
      const viewport = page.getViewport({ scale: Math.min(sharp, limit) })
      target.width = viewport.width
      target.height = viewport.height
      const task = page.render({ canvas: target, viewport })
      cancel = () => task.cancel()
      await task.promise
    }
    // Hủy vì cuộn qua nhanh hoặc đóng file không phải là lỗi.
    draw().catch((error) => !gone && console.error(error))
    return () => {
      gone = true
      cancel()
    }
  }, [pdf, number, width, near])

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={t('files.page', { page: number })}
      style={{ width, aspectRatio: ratio }}
      className="mx-auto mb-3 block bg-surface shadow-pop"
    />
  )
}
