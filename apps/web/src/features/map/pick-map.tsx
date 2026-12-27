import { useEffect, useRef, useState } from 'react'
import { useLocale } from '../../app/locale'
import { type Camera, createMap, maplibre, paintMap } from './engine'
import { useDark } from './use-dark'

type Spot = Pick<Camera, 'lat' | 'lng'>
const EMPTY: Camera = { lat: 14, lng: 108, zoom: 4.2 }
const CLOSE = 15

/** Bản đồ nhỏ với đúng một ghim. Chạm vào đâu thì ghim nhảy tới đó, ghim cũng kéo được. */
export default function PickMap(props: {
  value: Spot | null
  editable: boolean
  onPick: (spot: Spot) => void
}) {
  const { t, locale } = useLocale()
  const dark = useDark()
  const frame = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<maplibre.Map>()
  const [broken, setBroken] = useState(false)
  const latest = useRef(props)
  latest.current = props
  /** Chỗ vừa chọn ngay trên bản đồ này thì không dời khung nữa. */
  const own = useRef('')
  const { value, editable } = props

  useEffect(() => {
    if (!frame.current) return
    const { value: start } = latest.current
    let made: maplibre.Map
    try {
      made = createMap(frame.current, start ? { ...start, zoom: CLOSE } : EMPTY, t)
    } catch {
      return setBroken(true)
    }
    made.addControl(new maplibre.NavigationControl({ showCompass: false }), 'top-right')
    made.on('click', ({ lngLat }) => {
      if (!latest.current.editable) return
      const spot = lngLat.wrap()
      own.current = `${spot.lat},${spot.lng}`
      latest.current.onPick({ lat: spot.lat, lng: spot.lng })
    })
    setMap(made)
    return () => made.remove()
  }, [])
  useEffect(() => {
    if (map) paintMap(map, dark, locale)
  }, [map, dark, locale])

  const key = value && `${value.lat},${value.lng}`
  useEffect(() => {
    if (!map || !value) return
    const marker = new maplibre.Marker({ draggable: editable, color: 'var(--s-accent)' })
      .setLngLat(value)
      .addTo(map)
    marker.on('dragend', () => {
      const spot = marker.getLngLat().wrap()
      own.current = `${spot.lat},${spot.lng}`
      latest.current.onPick({ lat: spot.lat, lng: spot.lng })
    })
    if (own.current) own.current = ''
    else map.easeTo({ center: value, zoom: Math.max(CLOSE, map.getZoom()), duration: 500 })
    return () => {
      marker.remove()
    }
  }, [map, key, editable])

  return broken ? (
    <p className="grid h-full place-items-center px-4 text-center text-muted">
      {t('map.unsupported')}
    </p>
  ) : (
    <div ref={frame} className="size-full" />
  )
}
