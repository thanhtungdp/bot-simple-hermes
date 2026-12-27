import {
  locationOf,
  MAX_PLACES,
  type MapBox,
  type RecordPlace,
  type RecordPlaces,
  type RecordPlacesQuery,
} from '@simple/contracts'
import type { Tx } from '@simple/db'
import { type SQL, sql } from 'drizzle-orm'
import { AppError } from '../../kernel/errors'
import type { Principal } from '../../kernel/principal'
import { columnOf, displayValue, findField, pointOf, type StoredValue, sortKey } from '../tables'
import { liftOf } from './heavy'
import { resolveScope } from './records.repo'
import { cached } from './summary'

/** Trong khung có ít điểm thì trả từng điểm, để bấm vào là ra đúng dòng. */
const MAX_IN_BOX = 2_000
const MAX_CELLS = 10_000
/** Cạnh của một ô gom, nhỏ hơn cụm trên màn hình nên cụm vẫn tròn trịa. */
const CELL_PX = 24
/** Bản đồ ở mức 0 rộng chừng này điểm ảnh cho 360 độ, mỗi mức gấp đôi. */
const WORLD_PX = 512
/** Chưa biết đang xem khung nào thì chia vùng có điểm thành chừng này ô mỗi chiều. */
const CELLS_ACROSS = 64

const boxOf = (places: readonly Pick<RecordPlace, 'lat' | 'lng'>[]): MapBox | null => {
  if (places.length === 0) return null
  const box = { south: 90, west: 180, north: -90, east: -180 }
  for (const { lat, lng } of places) {
    box.south = Math.min(box.south, lat)
    box.north = Math.max(box.north, lat)
    box.west = Math.min(box.west, lng)
    box.east = Math.max(box.east, lng)
  }
  return box
}

/** Điểm nằm trong khung. Khung vắt qua đường đổi ngày thì tách làm hai. */
function insideOf(point: SQL, { south, west, north, east }: MapBox): SQL {
  const within = (from: number, to: number) =>
    sql`${point} <@ box(point(${south}::float8, ${from}::float8), point(${north}::float8, ${to}::float8))`
  if (west <= east) return within(west, east)
  return sql`(${within(west, 180)} or ${within(-180, east)})`
}

export async function findPlaces(
  tx: Tx,
  principal: Principal,
  { field: ref, tint: tintRef, box, zoom = 4, ...input }: RecordPlacesQuery,
): Promise<RecordPlaces> {
  const scope = await resolveScope(tx, principal, input)
  const { table, context } = scope
  const field = findField(table.fields, ref)
  if (field.type !== 'location') {
    throw new AppError('bad_request', `Cột ${field.name} không phải cột vị trí`)
  }
  const tint = tintRef ? findField(table.fields, tintRef) : undefined
  if (tint && tint.type !== 'select') {
    throw new AppError('bad_request', 'Chỉ tô màu được theo cột chọn một')
  }
  const [primary] = table.fields
  const heavy = liftOf(scope)
  const point = pointOf(field, 't.')
  const title = primary ? heavy.within(() => sortKey(primary, 't.')) : sql`null::text`
  const color = tint ? sql`${columnOf(tint, 't.')}::text` : sql`null::text`
  const inside = box ? sql` and ${insideOf(point, box)}` : sql``
  const from = sql`${heavy.from()} where ${heavy.where} and ${columnOf(field, 't.')} is not null${inside}`
  const viewer = table.partial ? principal.userId : null
  const nameOf = (value: StoredValue | undefined) => {
    if (!primary || value === null || value === undefined) return ''
    return displayValue(primary, value, context.directory)
  }

  const most = box ? MAX_IN_BOX : MAX_PLACES
  const single = await tx.execute<{ id: string; at: string; title: StoredValue; tint: string }>(sql`
    select t.id, ${columnOf(field, 't.')} as at, ${title} as title, ${color} as tint
    from ${from} limit ${most + 1}`)
  if (single.rows.length <= most) {
    const places = single.rows.flatMap((row) => {
      const at = locationOf(row.at)
      const own = { id: row.id, title: nameOf(row.title), count: 1, tint: row.tint }
      return at ? [{ ...own, ...at }] : []
    })
    return { exact: !box, box: boxOf(places), places }
  }

  // Chưa biết khung thì ước theo các điểm vừa đọc. Ước hụt mà ra quá nhiều ô thì chia thưa hơn.
  let step = (360 * CELL_PX) / (WORLD_PX * 2 ** zoom)
  if (!box) {
    const known = boxOf(single.rows.flatMap(({ at }) => locationOf(at) ?? []))
    const span = known ? Math.max(known.north - known.south, known.east - known.west) : 0
    step = Math.max(span, 0.001) / CELLS_ACROSS
  }
  // `offset 0` giữ cho mỗi dòng chỉ phải đọc tọa độ một lần, nhanh gấp rưỡi ở bảng triệu dòng.
  const gather = (size: number) =>
    cached(
      tx,
      sql`select count(*) as count, avg(p[0]) as lat, avg(p[1]) as lng,
          any_value(id)::text as id, any_value(title)::text as title, any_value(tint) as tint
        from (select t.id, ${title} as title, ${color} as tint, ${point} as p from ${from} offset 0) r
        group by floor(p[0] / ${size}::float8), floor(p[1] / ${size}::float8)
        limit ${MAX_CELLS + 1}`,
      viewer,
    )
  let cells = await gather(step)
  while (cells.length > MAX_CELLS) {
    step *= 4
    cells = await gather(step)
  }
  const places = cells.map((row): RecordPlace => {
    const count = Number(row.count)
    const one = count === 1
    return {
      id: one ? (row.id ?? null) : null,
      title: one ? nameOf(row.title) : '',
      lat: Number(row.lat),
      lng: Number(row.lng),
      count,
      tint: one ? (row.tint ?? null) : null,
    }
  })
  return { exact: false, box: boxOf(places), places }
}
