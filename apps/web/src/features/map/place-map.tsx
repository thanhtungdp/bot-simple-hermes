import type { MapLook } from '@simple/chat-core'
import type { MapBox, RecordPlace } from '@simple/contracts'
import { IconButton } from '@simple/ui-web'
import {
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { useLocale } from '../../app/locale'
import { Clusters, type Dot, MAX_ZOOM } from './clusters'
import { boxOfMap, type Camera, cameraOf, createMap, fitMap, maplibre, paintMap } from './engine'
import { MarkerLayer, type MarkerLook } from './marker-layer'
import { useDark } from './use-dark'

/** Chưa có điểm nào thì mở ra vùng này. */
const START: Camera = { lat: 14, lng: 108, zoom: 4.2 }
/** Từ mức này trở lên và chỉ có ít ghim thì hiện luôn tên. */
const NAMED_ZOOM = 11
const MAX_NAMED = 40
/** Phóng tới đây mà cụm vẫn chưa tách thì mở danh sách. */
const LIST_ZOOM = 19
/** Vẽ sẵn ngoài khung một chút để kéo nhẹ không thấy ghim ló ra muộn. */
const OVER = 0.12
/** Bề rộng của dãy nút bên phải, khung thông tin không nằm dưới nó. */
const TOOLS = 72

export interface Opened {
  dot: Dot
  places: RecordPlace[]
}
export interface PlaceMapHandle {
  fit: (box: MapBox) => void
}

const same = (box: MapBox) => box.north - box.south < 1e-5 && box.east - box.west < 1e-5
const spread = ({ south, west, north, east }: MapBox): MapBox => {
  const [high, wide] = [(north - south) * OVER, (east - west) * OVER]
  return { south: south - high, west: west - wide, north: north + high, east: east + wide }
}

/** Khung thông tin né phần thân ghim. Các góc cũng phải kê, nếu không nó đè lên ghim khi sát mép. */
const BESIDE_PIN: maplibre.Offset = {
  center: [0, 0],
  bottom: [0, -40],
  'bottom-left': [0, -40],
  'bottom-right': [0, -40],
  top: [0, 6],
  'top-left': [0, 6],
  'top-right': [0, 6],
  left: [18, -20],
  right: [-18, -20],
}

/** Bản đồ có ghim, cụm và khung thông tin. Không biết gì về bảng dữ liệu, nên app điện thoại dùng chung. */
export function PlaceMap(props: {
  ref?: Ref<PlaceMapHandle>
  places: readonly RecordPlace[]
  /** Khung ôm hết các điểm. `null` là chưa có điểm nào. */
  box: MapBox | null
  /** Đổi thì đưa mọi điểm vào tầm nhìn. */
  fitKey: string
  start?: Camera | undefined
  lookOf: (dot: Dot) => MarkerLook
  /** Đổi thì vẽ lại màu và tên các ghim. */
  lookKey: string
  selected?: string | undefined
  onLook?: (look: MapLook, camera: Camera) => void
  /** Giữ tay hoặc bấm chuột phải vào chỗ trống. */
  onHold?: ((at: { lat: number; lng: number }, point: { x: number; y: number }) => void) | undefined
  opened: Opened | undefined
  onOpen: (opened: Opened | undefined) => void
  /** Nội dung khung thông tin của ghim hoặc cụm đang mở. */
  popup: ReactNode
  /** Phần dưới bị tấm của app che. Ghim đang chọn không được nằm khuất sau nó. */
  bottom?: number
  /** Trong app thì chụm hai ngón, không cần nút. */
  pinched?: boolean
  children?: ReactNode
}) {
  const { t, locale } = useLocale()
  const { places, box, fitKey, lookKey, selected, opened, popup } = props
  const dark = useDark()
  const frame = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<maplibre.Map>()
  const [broken, setBroken] = useState(false)
  const [holder] = useState(() => document.createElement('div'))
  const latest = useRef(props)
  latest.current = props
  const clusters = useMemo(() => new Clusters(places), [places])
  const layer = useRef<MarkerLayer>(undefined)
  const known = useRef(clusters)
  known.current = clusters

  // Dựng một lần, mọi thay đổi sau đó đi qua các hiệu ứng riêng bên dưới.
  const [tools] = useState(() => ({
    draw: () => {},
    pick: (_: Dot) => {},
  }))
  useEffect(() => {
    const container = frame.current
    if (!container) return
    let made: maplibre.Map
    try {
      made = createMap(container, latest.current.start ?? START, t)
    } catch {
      return setBroken(true)
    }
    const markers = new MarkerLayer(
      made,
      (dot) => latest.current.lookOf(dot),
      (dot) => tools.pick(dot),
    )
    layer.current = markers
    let level = Number.NaN
    tools.draw = () => {
      level = Math.floor(made.getZoom())
      const dots = known.current.within(spread(boxOfMap(made)), made.getZoom())
      markers.draw(dots)
      const pins = dots.filter(({ place }) => place).length
      markers.name(made.getZoom() >= NAMED_ZOOM && pins <= MAX_NAMED)
      markers.mark(latest.current.opened?.dot.place?.id ?? latest.current.selected)
    }
    const tell = () =>
      latest.current.onLook?.({ box: boxOfMap(made), zoom: made.getZoom() }, cameraOf(made))
    let frameId = 0
    const onMove = () => {
      cancelAnimationFrame(frameId)
      frameId = requestAnimationFrame(() => {
        // Đang phóng thì chỉ gom lại khi sang mức khác. Kéo ngang thì ghim mới ló ra ngay.
        if (!made.isZooming() || Math.floor(made.getZoom()) !== level) tools.draw()
      })
    }
    made.on('move', onMove)
    made.on('moveend', () => {
      tools.draw()
      tell()
    })
    made.on('click', () => latest.current.onOpen(undefined))
    made.on('contextmenu', ({ lngLat, point }) =>
      latest.current.onHold?.({ lat: lngLat.lat, lng: lngLat.wrap().lng }, point),
    )
    const watcher = new ResizeObserver(() => made.resize())
    watcher.observe(container)
    setMap(made)
    return () => {
      cancelAnimationFrame(frameId)
      watcher.disconnect()
      made.remove()
      layer.current = undefined
    }
  }, [tools])

  tools.pick = (dot) => {
    if (!map) return
    const { onOpen } = latest.current
    const around = clusters.boxOf(dot)
    if (dot.place) return onOpen({ dot, places: [dot.place] })
    // Nhiều dòng cùng một chỗ thì phóng to mãi cũng không tách ra, nên mở danh sách.
    const places = clusters.leaves(dot).filter(({ id }) => id)
    const stuck = map.getZoom() >= LIST_ZOOM || (around !== null && same(around))
    if (stuck && places.length > 0) return onOpen({ dot, places })
    onOpen(undefined)
    const next = Math.min(MAX_ZOOM, map.getZoom() + 2)
    if (!around || same(around)) map.easeTo({ center: [dot.lng, dot.lat], zoom: next })
    else fitMap(map, around, { maxZoom: MAX_ZOOM })
  }

  useEffect(() => {
    if (map) paintMap(map, dark, locale)
  }, [map, dark, locale])
  useEffect(() => tools.draw(), [map, clusters, tools])
  const looked = useRef(lookKey)
  useEffect(() => {
    if (looked.current === lookKey) return
    looked.current = lookKey
    layer.current?.clear()
    tools.draw()
  }, [lookKey, tools])
  useEffect(() => {
    layer.current?.mark(opened?.dot.place?.id ?? selected)
  }, [opened, selected])

  // Lần đầu có điểm, hoặc vừa đổi bộ lọc: đưa hết vào tầm nhìn. Đã nhớ chỗ xem cũ thì giữ nguyên.
  const fitted = useRef(props.start ? fitKey : undefined)
  useEffect(() => {
    if (!map || !box || fitted.current === fitKey) return
    fitMap(map, box, { animate: fitted.current !== undefined })
    fitted.current = fitKey
  }, [map, box, fitKey])
  useImperativeHandle(props.ref, () => ({ fit: (next) => map && fitMap(map, next) }), [map])

  const at = opened && `${opened.dot.lng},${opened.dot.lat}`
  useEffect(() => {
    if (!map || !opened || !at) return
    const { lng, lat, place } = opened.dot
    const popped = new maplibre.Popup({
      closeButton: false,
      closeOnClick: false,
      focusAfterOpen: false,
      maxWidth: 'none',
      offset: place ? BESIDE_PIN : 26,
      className: 'map-popup',
    })
      .setLngLat([lng, lat])
      .setDOMContent(holder)
      .addTo(map)
    return () => {
      popped.remove()
    }
  }, [map, at, holder])

  // Khung thông tin bị mép bản đồ cắt thì kéo bản đồ vừa đủ để thấy hết.
  useEffect(() => {
    if (!map || !at) return
    const timer = setTimeout(() => {
      const outer = map.getContainer().getBoundingClientRect()
      const inner = holder.getBoundingClientRect()
      const over = (low: number, high: number) => Math.max(0, high) - Math.max(0, low)
      const x = over(outer.left + 12 - inner.left, inner.right - outer.right + TOOLS)
      const y = over(outer.top + 12 - inner.top, inner.bottom - outer.bottom + 12)
      if (x || y) map.panBy([x, y], { duration: 260 })
    }, 60)
    return () => clearTimeout(timer)
  }, [map, at, holder, popup])

  const { bottom = 0 } = props
  useEffect(() => {
    const place = bottom > 0 && selected && latest.current.places.find(({ id }) => id === selected)
    if (!map || !place) return
    const { y } = map.project([place.lng, place.lat])
    const over = y - (map.getContainer().clientHeight - bottom - 24)
    if (over > 0) map.panBy([0, over], { duration: 260 })
  }, [map, selected, bottom])

  if (broken) {
    return <p className="m-auto px-6 py-10 text-center text-muted">{t('map.unsupported')}</p>
  }
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      {/* Kiểu của thư viện đặt lại `position`, nên khung vẽ phải nằm trong một khung khác. */}
      <div className="absolute inset-0">
        <div ref={frame} className="size-full" />
      </div>
      <div className="absolute top-3 right-3 z-10 flex flex-col rounded-2xl border border-line bg-surface p-0.5">
        {!props.pinched && (
          <>
            <IconButton icon="plus" label={t('chart.zoomIn')} onClick={() => map?.zoomIn()} />
            <IconButton icon="minus" label={t('chart.zoomOut')} onClick={() => map?.zoomOut()} />
          </>
        )}
        {box && (
          <IconButton
            icon="expand"
            label={t('chart.fit')}
            onClick={() => map && fitMap(map, box)}
          />
        )}
      </div>
      {props.children}
      {opened && createPortal(popup, holder)}
    </div>
  )
}
