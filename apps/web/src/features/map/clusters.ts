import type { MapBox, RecordPlace } from '@simple/contracts'
import { boxAround } from '@simple/contracts/table-values'
import Supercluster from 'supercluster'

/** Hai điểm gần nhau hơn mức này trên màn hình thì gom lại. */
const RADIUS = 60
export const MAX_ZOOM = 20
/** Danh sách mở từ một cụm không cần dài hơn mức này. */
export const MAX_LEAVES = 200

interface Sum {
  sum: number
}
/** Một thứ được vẽ trên bản đồ: một dòng, hoặc nhiều dòng gom lại. */
export interface Dot {
  /** Giữ nguyên khi cụm không đổi, để không vẽ lại và không nhấp nháy. */
  key: string
  lat: number
  lng: number
  count: number
  /** Có khi là đúng một dòng. */
  place?: RecordPlace
  cluster?: number
}

/** Gom các điểm thành cụm theo mức phóng to. Điểm máy chủ đã gom sẵn thì cộng cả số dòng bên trong. */
export class Clusters {
  private readonly index: Supercluster<{ place: RecordPlace }, Sum>

  constructor(readonly places: readonly RecordPlace[]) {
    this.index = new Supercluster<{ place: RecordPlace }, Sum>({
      radius: RADIUS,
      maxZoom: MAX_ZOOM,
      map: ({ place }) => ({ sum: place.count }),
      reduce: (total, { sum }) => {
        total.sum += sum
      },
    })
    this.index.load(
      places.map((place) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [place.lng, place.lat] },
        properties: { place },
      })),
    )
  }

  /** Những gì cần vẽ trong khung. Mỗi mức phóng to nguyên là một cách gom. */
  within({ south, west, north, east }: MapBox, zoom: number): Dot[] {
    const level = Math.max(0, Math.min(MAX_ZOOM, Math.floor(zoom)))
    return this.index.getClusters([west, south, east, north], level).map((item): Dot => {
      const [lng = 0, lat = 0] = item.geometry.coordinates
      const { properties } = item
      if ('place' in properties) {
        const { place } = properties
        const { count } = place
        return {
          key: place.id ?? `${lng},${lat},${count}`,
          lat,
          lng,
          count,
          ...(place.id && { place }),
        }
      }
      const { sum, cluster_id } = properties
      return { key: `${lng},${lat},${sum}`, lat, lng, count: sum, cluster: cluster_id }
    })
  }

  leaves({ cluster, place }: Dot): RecordPlace[] {
    if (place) return [place]
    if (cluster === undefined) return []
    return this.index.getLeaves(cluster, MAX_LEAVES).map(({ properties }) => properties.place)
  }

  /** Khung ôm hết các điểm trong cụm. */
  boxOf({ cluster, lat, lng }: Dot): MapBox | null {
    if (cluster === undefined) return boxAround([{ lat, lng }])
    const leaves = this.index.getLeaves(cluster, Number.POSITIVE_INFINITY)
    return boxAround(leaves.map(({ properties }) => properties.place))
  }
}
