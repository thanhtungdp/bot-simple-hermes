import type { Field, MapBox, RecordPlace, RecordPlaces, TableRecord } from '@simple/contracts'
import { boxAround, locationOf, MAX_PLACES } from '@simple/contracts'
import { createStore } from 'zustand/vanilla'
import type { DataApi } from './api'
import type { RowsQuery } from './row-types'
import { cellText, localToday } from './values'
import type { WholeTable } from './whole-table'

/** Khung đang xem và mức phóng to. */
export interface MapLook {
  box: MapBox
  zoom: number
}

export interface PlacesState extends RecordPlaces {
  /** Tăng mỗi khi câu hỏi đổi: các điểm sau đó thuộc về một câu hỏi khác. */
  round: number
  loaded: boolean
  failed: boolean
}
export interface PlacesQuestion {
  query: Pick<RowsQuery, 'filter' | 'search'>
  field: string
  tint?: string | undefined
}

/** Lấy rộng hơn khung đang xem, để kéo một đoạn ngắn không phải hỏi lại. */
const MARGIN = 0.5
const MOVE_MS = 120
const REFRESH_MS = 300

const lngIn = (lng: number) => ((((lng + 180) % 360) + 360) % 360) - 180

/** Khung rộng thêm một nửa mỗi bên. Kinh độ được đưa về -180 tới 180, vắt qua 180° thì tây > đông. */
export function widened({ south, west, north, east }: MapBox): MapBox {
  const high = (north - south) * MARGIN
  const wide = (east - west) * MARGIN
  const whole = east - west + 2 * wide >= 360
  return {
    south: Math.max(-90, south - high),
    north: Math.min(90, north + high),
    west: whole ? -180 : lngIn(west - wide),
    east: whole ? 180 : lngIn(east + wide),
  }
}

/** Đưa các dòng đang giữ trên máy lên bản đồ. */
export function placesLocally(
  rows: readonly TableRecord[],
  fields: readonly Field[],
  { field, tint }: Pick<PlacesQuestion, 'field' | 'tint'>,
): RecordPlaces | undefined {
  const [primary] = fields
  const places = rows.flatMap((row): RecordPlace[] => {
    const at = locationOf(row.fields[field])
    if (!at) return []
    const color = tint ? row.fields[tint] : null
    return [
      {
        id: row.id,
        title: primary ? cellText(primary, row.fields[primary.id], () => undefined) : '',
        ...at,
        count: 1,
        tint: typeof color === 'string' ? color : null,
      },
    ]
  })
  return places.length > MAX_PLACES ? undefined : { exact: true, box: boxAround(places), places }
}

/**
 * Các điểm của một cách xem Bản đồ. Vài chục nghìn điểm thì lấy một lần rồi tự gom cụm, nhiều hơn thì
 * máy chủ gom sẵn theo khung đang xem.
 */
export class PlaceFeed {
  readonly store = createStore<PlacesState>(() => ({
    exact: false,
    box: null,
    places: [],
    round: 0,
    loaded: false,
    failed: false,
  }))
  private question: PlacesQuestion | undefined
  private look: MapLook | undefined
  /** Khung và mức phóng của lần hỏi gần nhất. Trống là hỏi cả bảng. */
  private asked: MapLook | undefined
  private turn = 0
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(
    private readonly tableId: string,
    private readonly api: Pick<DataApi, 'places'>,
    private readonly report: (error: unknown) => void,
    private readonly whole?: Pick<WholeTable, 'ask' | 'fields'>,
  ) {}

  open(question: PlacesQuestion) {
    this.question = question
    this.asked = undefined
    this.store.setState(({ round }) => ({ round: round + 1, loaded: false, failed: false }))
    this.later(0)
  }

  close() {
    this.turn += 1
    clearTimeout(this.timer)
    this.timer = undefined
  }

  /** Người dùng vừa kéo hoặc phóng bản đồ. */
  see(look: MapLook) {
    this.look = look
    const { exact, loaded } = this.store.getState()
    if (exact || !loaded || !this.isOutside(look)) return
    this.later(MOVE_MS, true)
  }

  /** Có dòng vừa đổi. */
  refresh() {
    this.later(this.local() ? 0 : REFRESH_MS)
  }

  private isOutside({ box, zoom }: MapLook) {
    const { asked } = this
    if (!asked || Math.floor(asked.zoom) !== Math.floor(zoom)) return true
    const { south, west, north, east } = asked.box
    if (box.south < south || box.north > north) return true
    if (west <= east) return box.west < west || box.east > east
    return lngIn(box.west) < west && lngIn(box.west) > east
  }

  private later(wait: number, inView = this.asked !== undefined) {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = undefined
      void this.load(inView)
    }, wait)
  }

  private local(): RecordPlaces | undefined {
    const { question, whole } = this
    if (!question || !whole) return undefined
    const { filter, search } = question.query
    const rows = whole.ask({ filter, sorts: [], search: search || undefined, today: localToday() })
    const { fields } = whole
    return rows && fields ? placesLocally(rows, fields, question) : undefined
  }

  private async load(inView: boolean) {
    const { question, look } = this
    if (!question) return
    this.turn += 1
    const { turn } = this
    const known = this.local()
    if (known) return this.show(known)
    const { query, field, tint } = question
    const asked = inView && look ? { box: widened(look.box), zoom: look.zoom } : undefined
    try {
      const found = await this.api.places({
        tableId: this.tableId,
        filter: query.filter,
        search: query.search || undefined,
        today: localToday(),
        field,
        tint,
        ...asked,
      })
      if (turn !== this.turn) return
      this.asked = asked
      // Hỏi theo khung đang xem thì chỉ biết các điểm trong khung, còn nút xem toàn bộ cần cả bảng.
      this.show(asked ? { ...found, box: this.store.getState().box } : found)
      // Vừa phóng to thêm trong lúc chờ.
      if (!found.exact && this.look && asked && this.isOutside(this.look)) this.later(0, true)
    } catch (error) {
      if (turn !== this.turn) return
      if (!this.store.getState().failed) this.report(error)
      this.store.setState({ failed: true })
    }
  }

  private show(found: RecordPlaces) {
    this.store.setState({ ...found, loaded: true, failed: false })
  }
}
