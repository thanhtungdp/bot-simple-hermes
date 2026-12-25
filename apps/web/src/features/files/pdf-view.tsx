import { contentUrl } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import {
  type CSSProperties,
  type PointerEvent,
  type RefObject,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useLocale } from '../../app/locale'
import { Loading } from './file-viewer'
import { createThrow, glide } from './motion'
import { useLoaded } from './use-loaded'
import { usePinch } from './use-pinch'
import { clamp, type ZoomProps } from './zoom'

GlobalWorkerOptions.workerSrc = workerUrl

/** Bảng mã, phông chuẩn và bộ giải mã ảnh, được `vite.config.ts` chép kèm bản build. */
const ASSETS = import.meta.env.DEV ? '/node_modules/pdfjs-dist' : '/assets/pdf'
const MAX_WIDTH = 900
const MIN_ZOOM = 0.5
const MAX_ZOOM = 5
const REDRAW_MS = 160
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

/** Đo lại chỗ trống theo bề ngang khung, trừ phần đệm hai bên. */
function useRoom(box: RefObject<HTMLElement | null>) {
  const [room, setRoom] = useState(0)
  useLayoutEffect(() => {
    if (!box.current) return
    const observer = new ResizeObserver(([entry]) => setRoom(entry?.contentRect.width ?? 0))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [box])
  return Math.min(room, MAX_WIDTH)
}

export default function PdfView(props: ZoomProps & { file: FileInfo }) {
  const { file } = props
  const opened = useLoaded(file.id, (signal) => openPdf(file, signal))
  return opened ? <Pages {...props} {...opened} /> : <Loading />
}

/**
 * Khi phóng, bề ngang trang đổi ngay qua biến CSS nên hình giãn ra tức thì. Dừng tay một chút rồi
 * mới vẽ lại cho nét.
 */
function Pages({
  file,
  pdf,
  ratio,
  zoomer,
  onZoom,
}: ZoomProps & { file: FileInfo; pdf: PDFDocumentProxy; ratio: number }) {
  const box = useRef<HTMLDivElement>(null)
  const pages = useRef<HTMLDivElement>(null)
  const room = useRoom(box)
  const zoom = useRef(1)
  const [sharp, setSharp] = useState(1)
  const redraw = useRef<ReturnType<typeof setTimeout>>(undefined)
  const cancel = useRef(() => {})
  useEffect(
    () => () => {
      clearTimeout(redraw.current)
      cancel.current()
    },
    [],
  )

  /** Điểm đang nằm dưới con trỏ phải đứng yên. */
  const zoomTo = (wanted: number, x: number, y: number) => {
    const [view, sheet] = [box.current, pages.current]
    if (!view || !sheet) return
    const next = clamp(wanted, MIN_ZOOM, MAX_ZOOM)
    if (next === zoom.current) return
    const before = sheet.getBoundingClientRect()
    const [u, v] = [(x - before.left) / before.width, (y - before.top) / before.height]
    zoom.current = next
    sheet.style.setProperty('--zoom', String(next))
    const after = sheet.getBoundingClientRect()
    view.scrollLeft += after.left + u * after.width - x
    view.scrollTop += after.top + v * after.height - y
    onZoom(next)
    clearTimeout(redraw.current)
    redraw.current = setTimeout(() => setSharp(next), REDRAW_MS)
  }
  const glideTo = (target: number) => {
    cancel.current()
    const area = box.current?.getBoundingClientRect()
    if (!area) return
    const from = zoom.current
    const to = clamp(target, MIN_ZOOM, MAX_ZOOM)
    const [x, y] = [area.left + area.width / 2, area.top + area.height / 2]
    cancel.current = glide((part) => zoomTo(from * (to / from) ** part, x, y))
  }
  useImperativeHandle(zoomer, () => ({
    by: (factor) => glideTo(zoom.current * factor),
    reset: () => glideTo(1),
  }))
  const move = (dx: number, dy: number) => box.current?.scrollBy(-dx, -dy)
  usePinch(box, {
    onMove: move,
    onZoom: (factor, x, y) => {
      cancel.current()
      zoomTo(zoom.current * factor, x, y)
    },
  })
  const drag = useMouseDrag(move)

  return (
    <div
      ref={box}
      {...drag}
      className="h-full cursor-grab touch-pan-x touch-pan-y overflow-auto p-3 active:cursor-grabbing"
    >
      <div
        ref={pages}
        className="mx-auto"
        style={
          { '--fit': `${room}px`, width: 'calc(var(--fit) * var(--zoom, 1))' } as CSSProperties
        }
      >
        {room > 0 &&
          Array.from({ length: pdf.numPages }, (_, index) => (
            <Page
              key={`${file.id}-${index + 1}`}
              pdf={pdf}
              number={index + 1}
              width={room * sharp}
              ratio={ratio}
            />
          ))}
      </div>
    </div>
  )
}

/** Ngón tay và trackpad đã cuộn được sẵn, chỉ chuột cần kéo. */
function useMouseDrag(move: (dx: number, dy: number) => void) {
  const latest = useRef(move)
  latest.current = move
  const [toss] = useState(() => createThrow((dx, dy) => latest.current(dx, dy)))
  const last = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => toss.stop, [toss])
  return {
    onWheel: toss.stop,
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.pointerType !== 'mouse' || event.button !== 0) return
      // Bấm vào thanh cuộn thì để trình duyệt lo.
      const { left, top } = event.currentTarget.getBoundingClientRect()
      if (event.clientX - left > event.currentTarget.clientWidth) return
      if (event.clientY - top > event.currentTarget.clientHeight) return
      event.currentTarget.setPointerCapture(event.pointerId)
      last.current = { x: event.clientX, y: event.clientY }
      toss.begin()
    },
    onPointerMove({ clientX: x, clientY: y }: PointerEvent) {
      if (!last.current) return
      toss.drag(x - last.current.x, y - last.current.y)
      last.current = { x, y }
    },
    onPointerUp() {
      if (last.current) toss.release()
      last.current = null
    },
    onPointerCancel() {
      last.current = null
    },
  }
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
      // Vẽ ở ngoài rồi mới chép vào, để trang không nháy trắng khi đổi cỡ.
      const fresh = document.createElement('canvas')
      fresh.width = viewport.width
      fresh.height = viewport.height
      const task = page.render({ canvas: fresh, viewport })
      cancel = () => task.cancel()
      await task.promise
      if (gone) return
      target.width = fresh.width
      target.height = fresh.height
      target.getContext('2d')?.drawImage(fresh, 0, 0)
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
      style={{ aspectRatio: ratio }}
      className="mb-[1.5%] block w-full bg-surface shadow-pop"
    />
  )
}
