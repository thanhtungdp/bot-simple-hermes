import { contentUrl } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { type PointerEvent, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { createThrow, glide } from './motion'
import { NoView } from './simple-views'
import { usePinch } from './use-pinch'
import { clamp, type ZoomProps } from './zoom'

const MAX_ZOOM = 8
const DOUBLE_TAP = 2.5

/**
 * Ảnh phóng, thu và kéo được bằng trackpad, chuột và ngón tay. Vị trí nằm trong ref và ghi thẳng
 * vào `transform`, để mỗi khung hình không phải vẽ lại cả cây React.
 */
export function ImageView({ file, zoomer, onZoom }: ZoomProps & { file: FileInfo }) {
  const [failed, setFailed] = useState(false)
  const frame = useRef<HTMLDivElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const at = useRef({ scale: 1, x: 0, y: 0 })
  const cancel = useRef(() => {})
  const shown = useRef(1)

  /** Không cho kéo ảnh ra khỏi khung. Chiều nào nhỏ hơn khung thì nằm giữa. */
  const place = (scale: number, x: number, y: number) => {
    const box = frame.current
    const picture = image.current
    if (!box || !picture) return
    const { clientWidth: width, clientHeight: height } = box
    const natural = {
      width: picture.naturalWidth || file.width || width,
      height: picture.naturalHeight || file.height || height,
    }
    const fit = Math.min(width / natural.width, height / natural.height)
    const keep = (value: number, room: number, size: number) => {
      const margin = (room - size) / 2
      if (size * scale <= room) return (room - room * scale) / 2
      return clamp(value, room - (margin + size) * scale, -margin * scale)
    }
    at.current = {
      scale,
      x: keep(x, width, natural.width * fit),
      y: keep(y, height, natural.height * fit),
    }
    picture.style.transform = `translate(${at.current.x}px, ${at.current.y}px) scale(${scale})`
    box.style.cursor = scale > 1 ? 'grab' : 'zoom-in'
    if (shown.current !== scale) {
      shown.current = scale
      onZoom(scale)
    }
  }
  const zoomTo = (wanted: number, clientX: number, clientY: number) => {
    const box = frame.current?.getBoundingClientRect()
    if (!box) return
    const { scale, x, y } = at.current
    const next = clamp(wanted, 1, MAX_ZOOM)
    const [px, py] = [clientX - box.left, clientY - box.top]
    place(next, px - ((px - x) * next) / scale, py - ((py - y) * next) / scale)
  }
  const move = (dx: number, dy: number) => {
    const { scale, x, y } = at.current
    place(scale, x + dx, y + dy)
  }
  const [toss] = useState(() => createThrow((dx, dy) => latest.current.move(dx, dy)))
  const latest = useRef({ move, place })
  latest.current = { move, place }
  const halt = () => {
    cancel.current()
    toss.stop()
  }
  const glideTo = (target: number, clientX: number, clientY: number) => {
    halt()
    const from = at.current.scale
    const to = clamp(target, 1, MAX_ZOOM)
    cancel.current = glide((part) => zoomTo(from * (to / from) ** part, clientX, clientY))
  }
  const fromCenter = (target: number) => {
    const box = frame.current?.getBoundingClientRect()
    if (box) glideTo(target, box.left + box.width / 2, box.top + box.height / 2)
  }
  useImperativeHandle(zoomer, () => ({
    by: (factor) => fromCenter(at.current.scale * factor),
    reset: () => fromCenter(1),
  }))
  usePinch(frame, {
    onMove: move,
    onZoom: (factor, x, y) => {
      halt()
      zoomTo(at.current.scale * factor, x, y)
    },
  })

  useEffect(() => {
    const box = frame.current
    if (!box) return
    // Đang phóng to thì hai ngón trên trackpad là kéo ảnh.
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey || at.current.scale === 1) return
      event.preventDefault()
      latest.current.move(-event.deltaX, -event.deltaY)
    }
    const observer = new ResizeObserver(() => {
      const { scale, x, y } = at.current
      latest.current.place(scale, x, y)
    })
    observer.observe(box)
    box.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      observer.disconnect()
      box.removeEventListener('wheel', onWheel)
      cancel.current()
      toss.stop()
    }
  }, [toss])

  const dragging = useRef<{ id: number; x: number; y: number } | null>(null)
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    halt()
    // Ngón thứ hai chạm vào thì đó là chụm, không phải kéo.
    if (!event.isPrimary || event.button !== 0) {
      dragging.current = null
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    dragging.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    toss.begin()
  }
  const onPointerMove = (event: PointerEvent) => {
    const drag = dragging.current
    if (drag?.id !== event.pointerId || at.current.scale === 1) return
    toss.drag(event.clientX - drag.x, event.clientY - drag.y)
    dragging.current = { id: drag.id, x: event.clientX, y: event.clientY }
  }
  const onPointerUp = () => {
    if (dragging.current && at.current.scale > 1) toss.release()
    dragging.current = null
  }

  if (failed) return <NoView file={file} reason="broken" />
  const preview = file.hasPreview ? `url("${contentUrl(file.id, '?preview=true')}")` : undefined
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: phím và nút trên đầu trang làm được việc tương tự
    <div
      ref={frame}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        dragging.current = null
      }}
      onDoubleClick={(event) =>
        glideTo(at.current.scale > 1 ? 1 : DOUBLE_TAP, event.clientX, event.clientY)
      }
      className="h-full touch-none overflow-hidden select-none"
    >
      <img
        ref={image}
        src={contentUrl(file.id)}
        alt={file.name}
        draggable={false}
        onError={() => setFailed(true)}
        // Ảnh thu nhỏ đã có sẵn trên máy, hiện tạm trong lúc tải ảnh gốc.
        style={{ backgroundImage: preview }}
        className="size-full origin-top-left bg-contain bg-center bg-no-repeat object-contain"
      />
    </div>
  )
}
