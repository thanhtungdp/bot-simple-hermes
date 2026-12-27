import type { Dot } from './clusters'
import { maplibre } from './engine'

export interface MarkerLook {
  /** Chữ trong cụm. */
  text: string
  /** Tên đọc cho người dùng trình đọc màn hình. */
  label: string
  /** Tên hiện cạnh ghim khi đủ chỗ. */
  title: string
  color: string
}

interface Shown {
  dot: Dot
  marker: maplibre.Marker
  body: HTMLElement
}

const MOVE = { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }
/** Cụm tách ra từ chỗ xa hơn mức này thì hiện tại chỗ, bay ngang màn hình trông rối. */
const MAX_FLY = 260
const PIN = 'M15 1C7.3 1 1 7.2 1 14.9 1 25 15 37 15 37s14-12 14-22.1C29 7.2 22.7 1 15 1Z'

const sizeOf = (count: number) => (count < 10 ? 36 : count < 100 ? 42 : count < 1_000 ? 50 : 60)

function pinOf(look: MarkerLook) {
  const body = document.createElement('span')
  body.className = 'relative block'
  body.innerHTML = `<svg width="30" height="38" viewBox="0 0 30 38" aria-hidden="true"><path d="${PIN}" fill="${look.color}" stroke="var(--s-surface)" stroke-width="2"/><circle cx="15" cy="14.5" r="5" fill="var(--s-surface)"/></svg>`
  const title = document.createElement('span')
  title.dataset.title = ''
  title.textContent = look.title
  title.className =
    'pointer-events-none absolute top-1.5 left-full ml-1 hidden max-w-44 truncate rounded-lg bg-surface/90 px-1.5 text-[12px] leading-5 font-semibold text-ink shadow-pop'
  body.append(title)
  return body
}

function bubbleOf(look: MarkerLook, count: number) {
  const body = document.createElement('span')
  const size = sizeOf(count)
  body.className =
    'grid place-items-center rounded-full bg-accent text-[13px] font-bold text-on-accent tabular-nums shadow-pop outline-5 outline-accent/25'
  Object.assign(body.style, { width: `${size}px`, height: `${size}px` })
  body.textContent = look.text
  return body
}

/** Các ghim và cụm đang hiện. Cụm tách ra hay nhập vào nhau thì trượt từ chỗ cũ sang chỗ mới. */
export class MarkerLayer {
  private readonly shown = new Map<string, Shown>()
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(
    private readonly map: maplibre.Map,
    private readonly lookOf: (dot: Dot) => MarkerLook,
    private readonly onPick: (dot: Dot) => void,
  ) {}

  get size() {
    return this.shown.size
  }

  draw(dots: readonly Dot[]) {
    const wanted = new Set(dots.map(({ key }) => key))
    const gone = [...this.shown.values()].filter(({ dot }) => !wanted.has(dot.key))
    const fresh: Shown[] = []
    for (const dot of dots) {
      const known = this.shown.get(dot.key)
      if (!known) fresh.push(this.add(dot))
      else if (
        known.dot.place?.title !== dot.place?.title ||
        known.dot.place?.tint !== dot.place?.tint
      ) {
        known.marker.remove()
        this.add(dot)
      } else {
        // Mã cụm đổi theo từng lần gom dù cụm vẫn thế.
        known.dot = dot
      }
    }
    for (const { dot, body } of fresh) this.fly(body, dot, gone, 'from')
    for (const item of gone) this.leave(item, fresh)
  }

  /** Tên và màu có thể đã đổi: bỏ hết để vẽ lại. */
  clear() {
    for (const { marker } of this.shown.values()) marker.remove()
    this.shown.clear()
  }

  elementOf = (key: string) => this.shown.get(key)?.marker.getElement()

  private add(dot: Dot): Shown {
    const look = this.lookOf(dot)
    const element = document.createElement('button')
    element.type = 'button'
    element.setAttribute('aria-label', look.label)
    element.dataset.dot = dot.place ? 'one' : 'many'
    if (dot.place) element.dataset.record = dot.place.id ?? ''
    element.className = 'cursor-pointer rounded-full outline-offset-4 outline-accent'
    const body = dot.place ? pinOf(look) : bubbleOf(look, dot.count)
    element.append(body)
    const marker = new maplibre.Marker({ element, anchor: dot.place ? 'bottom' : 'center' })
      .setLngLat([dot.lng, dot.lat])
      .addTo(this.map)
    // Thư viện tự đặt nhãn "Map marker" bằng tiếng Anh.
    element.setAttribute('aria-label', look.label)
    const item = { dot, marker, body }
    element.addEventListener('click', (event) => {
      event.stopPropagation()
      this.onPick(item.dot)
    })
    this.shown.set(dot.key, item)
    return item
  }

  private nearest(dot: Dot, others: readonly Shown[]) {
    const at = this.map.project([dot.lng, dot.lat])
    let found: { x: number; y: number; far: number } | undefined
    for (const other of others) {
      const point = this.map.project([other.dot.lng, other.dot.lat])
      const [x, y] = [point.x - at.x, point.y - at.y]
      const far = Math.hypot(x, y)
      if (far < (found?.far ?? MAX_FLY)) found = { x, y, far }
    }
    return found
  }

  private fly(body: HTMLElement, dot: Dot, others: readonly Shown[], way: 'from' | 'to') {
    if (this.calm) return undefined
    const near = this.nearest(dot, others)
    const away = {
      opacity: 0,
      transform: near ? `translate(${near.x}px, ${near.y}px) scale(0.6)` : 'scale(0.6)',
    }
    const here = { opacity: 1, transform: 'none' }
    return body.animate(way === 'from' ? [away, here] : [here, away], MOVE)
  }

  private leave({ dot, marker, body }: Shown, fresh: readonly Shown[]) {
    this.shown.delete(dot.key)
    const element = marker.getElement()
    element.style.pointerEvents = 'none'
    element.setAttribute('aria-hidden', 'true')
    const motion = this.fly(body, dot, fresh, 'to')
    if (!motion) return marker.remove()
    motion.onfinish = () => marker.remove()
    motion.oncancel = () => marker.remove()
  }

  /** Ít ghim thì hiện luôn tên bên cạnh. */
  name(on: boolean) {
    for (const { body } of this.shown.values()) {
      body.querySelector('[data-title]')?.classList.toggle('hidden', !on)
    }
  }

  /** Ghim đang mở thì to hơn và nằm trên cùng. */
  mark(id: string | undefined) {
    for (const { dot, marker, body } of this.shown.values()) {
      const on = id !== undefined && dot.place?.id === id
      marker.getElement().style.zIndex = on ? '2' : ''
      body.style.scale = on ? '1.25' : ''
      body.style.transformOrigin = '15px 100%'
      body.style.transition = 'scale 160ms ease-out'
    }
  }
}
