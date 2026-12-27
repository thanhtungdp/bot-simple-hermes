import {
  dataApi,
  describeError,
  groupFields,
  PlaceFeed,
  type PlacesQuestion,
} from '@simple/chat-core'
import type { TableRecord } from '@simple/contracts'
import {
  directionsLink,
  formatLocation,
  formatNumber,
  mapLink,
} from '@simple/contracts/table-values'
import { Icon, Spinner, toast } from '@simple/ui-web'
import { useEffect, useMemo, useState } from 'react'
import { useStore } from 'zustand'
import { useLocale } from '../../../app/locale'
import type { Camera } from '../../map/engine'
import { type Opened, PlaceMap } from '../../map/place-map'
import { useDataStore } from '../use-data'
import { useTableChanges } from '../use-rows'
import { RecordCard } from './record-card'
import { cardFields, type ViewProps } from './view-props'

const PLAIN = 'var(--s-accent)'

function savedCamera(key: string): Camera | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as Camera | null
    return saved && [saved.lat, saved.lng, saved.zoom].every(Number.isFinite) ? saved : undefined
  } catch {
    return undefined
  }
}

function usePlaces({ table, rows, query }: ViewProps, field: string, tint: string | undefined) {
  const { t } = useLocale()
  const data = useDataStore()
  const [feed] = useState(
    () =>
      new PlaceFeed(
        table.id,
        dataApi,
        (error) => toast(describeError(t, error)),
        data.wholes.of(table.id),
      ),
  )
  const { filter, search } = query
  const key = JSON.stringify([filter, search, field, tint])
  useEffect(() => {
    const question: PlacesQuestion = { query: { filter, search }, field, tint }
    feed.open(question)
    return () => feed.close()
  }, [feed, key])
  useTableChanges(table, () => feed.refresh())
  // Bảng giữ trên máy vừa theo kịp, hoặc chính người này vừa sửa.
  const version = useStore(rows.store, (state) => state.version)
  const { exact, loaded } = useStore(feed.store)
  useEffect(() => {
    if (exact && loaded) feed.refresh()
  }, [feed, version])
  return feed
}

/** Dòng nằm trong phần đã tải thì dùng luôn, không thì đọc riêng. */
function useRecordAt({ table, rows }: ViewProps, id: string | null | undefined) {
  const version = useStore(rows.store, (state) => state.version)
  const [own, setOwn] = useState<TableRecord>()
  const known = id ? rows.find(id) : undefined
  const missing = Boolean(id) && !known
  useEffect(() => {
    if (!missing || !id) return
    let current = true
    dataApi.record(table.id, id).then(
      (record) => current && setOwn(record),
      () => {},
    )
    return () => {
      current = false
    }
  }, [table.id, id, missing, version])
  return known ?? (own?.id === id ? own : undefined)
}

function OnePlace(props: ViewProps & { id: string; at: { lat: number; lng: number }; by: string }) {
  const { t } = useLocale()
  const { table, config, openedId, pathOf, id, at, by } = props
  const record = useRecordAt(props, id)
  const fields = useMemo(() => cardFields(table, config, by), [table, config, by])
  if (!record) {
    return (
      <div className="grid h-24 w-64 place-items-center">
        <Spinner size={22} />
      </div>
    )
  }
  const link =
    'flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 font-semibold text-accent text-[14px] hover:bg-hover'
  return (
    <div className="w-72 max-w-[calc(100vw-48px)]">
      <RecordCard
        table={table}
        record={record}
        fields={fields}
        to={pathOf(id)}
        opened={id === openedId}
        className="max-h-80 overflow-hidden border-0!"
      />
      <div className="flex border-t border-line pt-1">
        <a href={directionsLink(at)} target="_blank" rel="noreferrer" className={link}>
          <Icon name="route" size={18} />
          {t('map.directions')}
        </a>
        <a href={mapLink(at)} target="_blank" rel="noreferrer" className={link}>
          <Icon name="openTab" size={18} />
          Google Maps
        </a>
      </div>
    </div>
  )
}

/** Nhiều dòng ở cùng một chỗ. */
function ManyPlaces({ opened, onPick }: { opened: Opened; onPick: (opened: Opened) => void }) {
  const { t, locale } = useLocale()
  const { places, dot } = opened
  const sorted = useMemo(
    () => places.toSorted((a, b) => a.title.localeCompare(b.title, locale, { numeric: true })),
    [places, locale],
  )
  return (
    <div className="w-64 max-w-[calc(100vw-48px)]">
      <p className="px-3 pt-1.5 pb-1 text-[13px] font-semibold text-muted">
        {t('data.groupCount', { count: formatNumber(dot.count, locale) })}
      </p>
      <ul className="max-h-64 overflow-y-auto overscroll-contain">
        {sorted.map((place) => (
          <li key={place.id}>
            <button
              type="button"
              onClick={() => onPick({ dot: { ...dot, place }, places: [place] })}
              className="flex min-h-10 w-full items-center rounded-xl px-3 text-left font-medium hover:bg-hover"
            >
              <span className="truncate">{place.title || t('data.unnamed')}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function MapOf(props: ViewProps & { by: string }) {
  const { t, locale } = useLocale()
  const { table, rows, config, editable, openedId, onAdd, by, viewId } = props
  const tint = table.fields.find(({ id, type }) => id === config.tint && type === 'select')
  const feed = usePlaces(props, by, tint?.id)
  const { places, box, exact, loaded } = useStore(feed.store)
  const total = useStore(rows.store, (state) => state.count)
  const [opened, setOpened] = useState<Opened>()
  const [hold, setHold] = useState<{ at: { lat: number; lng: number }; x: number; y: number }>()
  const cameraKey = `simple.map.${viewId}`
  const [start] = useState(() => savedCamera(cameraKey))
  // Dòng vừa bị xóa, bị lọc mất hoặc dời chỗ thì đóng khung thông tin của nó.
  useEffect(() => {
    const id = opened?.dot.place?.id
    if (!id || !exact) return
    const now = places.find((place) => place.id === id)
    if (now?.lat !== opened.dot.place?.lat || now?.lng !== opened.dot.place?.lng)
      setOpened(undefined)
  }, [places])
  const colorOf = (choice: string | null | undefined) => {
    const color = tint?.choices.find(({ id }) => id === choice)?.color
    return color ? `var(--s-choice-${color}-ink)` : tint ? 'var(--s-muted)' : PLAIN
  }
  const missing = loaded && exact && total !== null ? total - places.length : 0
  const place = opened?.dot.place
  const popup = !opened ? null : place?.id ? (
    <OnePlace {...props} id={place.id} at={place} />
  ) : (
    <ManyPlaces opened={opened} onPick={setOpened} />
  )
  // Bảng lớn chỉ biết màu của vài ghim đang hiện, nên kê đủ mọi lựa chọn.
  const used =
    tint?.choices.filter(({ id }) => !exact || places.some((item) => item.tint === id)) ?? []
  return (
    <div className="flex min-h-0 flex-1 flex-col border-t border-line">
      <PlaceMap
        places={places}
        box={box}
        fitKey={JSON.stringify([query(props), by])}
        start={start}
        lookOf={(dot) => ({
          text: formatNumber(dot.count, locale),
          title: dot.place?.title ?? '',
          label: dot.place
            ? dot.place.title || t('data.unnamed')
            : t('data.groupCount', { count: formatNumber(dot.count, locale) }),
          color: colorOf(dot.place?.tint),
        })}
        lookKey={JSON.stringify(tint?.choices ?? null)}
        selected={openedId}
        onLook={(look, camera) => {
          feed.see(look)
          localStorage.setItem(cameraKey, JSON.stringify(camera))
          setHold(undefined)
        }}
        onHold={editable ? (at, { x, y }) => setHold({ at, x, y }) : undefined}
        opened={opened}
        onOpen={(next) => {
          setOpened(next)
          setHold(undefined)
        }}
        popup={popup}
      >
        {hold && (
          <button
            type="button"
            style={{ left: hold.x, top: hold.y }}
            onClick={() => {
              setHold(undefined)
              onAdd({ [by]: formatLocation(hold.at) })
            }}
            className="absolute z-10 flex h-11 animate-pop items-center gap-2 rounded-2xl border border-line bg-surface px-4 font-semibold whitespace-nowrap shadow-pop"
          >
            <Icon name="plus" size={18} />
            {t('map.addHere')}
          </button>
        )}
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex max-w-[calc(100%-72px)] flex-wrap gap-1.5">
          {used.map((choice) => (
            <span
              key={choice.id}
              className="flex h-7 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-[13px] font-medium"
            >
              <span className="size-2.5 rounded-full" style={{ background: colorOf(choice.id) }} />
              {choice.name}
            </span>
          ))}
          {missing > 0 && (
            <span className="flex h-7 items-center rounded-full border border-line bg-surface px-2.5 text-[13px] text-muted">
              {t('map.noPlace', { count: formatNumber(missing, locale) })}
            </span>
          )}
        </div>
        {!loaded && (
          <span className="absolute top-3 left-3 z-10 grid size-10 place-items-center rounded-full bg-surface shadow-pop">
            <Spinner size={20} />
          </span>
        )}
      </PlaceMap>
    </div>
  )
}
const query = ({ query: { filter, search } }: ViewProps) => [filter, search]

/** Mỗi dòng là một ghim trên bản đồ, theo một cột vị trí. */
export default function MapView(props: ViewProps) {
  const { t } = useLocale()
  const fields = groupFields('map', props.table.fields)
  const by = fields.find(({ id }) => id === props.config.by) ?? fields[0]
  if (!by) return <p className="px-5 py-10 text-center text-muted">{t('data.needs.map')}</p>
  return <MapOf key={by.id} {...props} by={by.id} />
}
