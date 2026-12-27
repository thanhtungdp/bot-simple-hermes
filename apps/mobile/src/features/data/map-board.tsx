import { CHOICE_TONES } from '@simple/brand'
import {
  dataApi,
  describeError,
  type FromBoard,
  type MapCamera,
  type MapPage,
  PlaceFeed,
  type RowsQuery,
  type TableRows,
} from '@simple/chat-core'
import type { CellInput, Field, RecordPlace, Table, TableRecord } from '@simple/contracts'
import {
  directionsLink,
  formatLocation,
  formatNumber,
  mapLink,
} from '@simple/contracts/table-values'
import * as Linking from 'expo-linking'
import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { create, useStore } from 'zustand'
import { useAct } from '../../lib/act'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { Button, IconButton } from '../../ui/button'
import { Press } from '../../ui/press'
import { ActionRow, Sheet } from '../../ui/sheet'
import { Txt } from '../../ui/text'
import { toast } from '../../ui/toast'
import { BoardFrame } from './board-frame'
import { CardFace } from './record-card'
import { useDataStore, useTableChanges } from './use-data'

const useStyles = makeStyles((look) => ({
  fill: { flex: 1 },
  low: { position: 'absolute', left: 12, right: 12, pointerEvents: 'box-none' },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginRight: 56,
    pointerEvents: 'none',
  },
  chip: {
    height: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 14,
    paddingHorizontal: 10,
    backgroundColor: look.surface,
    borderWidth: 1,
    borderColor: look.line,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  card: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 480,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: look.line,
    backgroundColor: look.surface,
    paddingBottom: 8,
  },
  face: { paddingRight: 40 },
  shut: { position: 'absolute', top: 4, right: 4 },
  acts: { flexDirection: 'row', justifyContent: 'space-evenly', gap: 8, paddingHorizontal: 10 },
  wait: { height: 96 },
  row: { minHeight: 50, justifyContent: 'center', paddingHorizontal: 22 },
}))

/** Chỗ đang xem của từng bản đồ, để ra ngoài rồi vào lại vẫn đúng chỗ. */
const useCameras = create<Record<string, MapCamera>>(() => ({}))

function useFeed(table: Table, rows: TableRows, query: RowsQuery, by: string, tint?: string) {
  const { t } = useLocale()
  const data = useDataStore()
  const feed = useMemo(
    () =>
      new PlaceFeed(
        table.id,
        dataApi,
        (error) => toast(describeError(t, error)),
        data.wholes.of(table.id),
      ),
    [table.id, data, t],
  )
  const { filter, search } = query
  const key = JSON.stringify([filter, search, by, tint])
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` là nội dung của câu hỏi
  useEffect(() => {
    feed.open({ query: { filter, search }, field: by, tint })
    return () => feed.close()
  }, [feed, key])
  useTableChanges(table, () => feed.refresh())
  const version = useStore(rows.store, (state) => state.version)
  const { exact, loaded } = useStore(feed.store)
  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ khi có dòng vừa đổi
  useEffect(() => {
    if (exact && loaded) feed.refresh()
  }, [feed, version])
  return { feed, key }
}

function useRecordAt(table: Table, rows: TableRows, id: string | null) {
  const version = useStore(rows.store, (state) => state.version)
  const [own, setOwn] = useState<TableRecord>()
  const known = id ? rows.find(id) : undefined
  const missing = id !== null && !known
  // biome-ignore lint/correctness/useExhaustiveDependencies: dòng vừa đổi thì đọc lại
  useEffect(() => {
    if (!missing || !id) return
    let live = true
    dataApi.record(table.id, id).then(
      (record) => live && setOwn(record),
      () => {},
    )
    return () => {
      live = false
    }
  }, [table.id, id, missing, version])
  return known ?? (own?.id === id ? own : undefined)
}

/** Tấm của ghim đang chọn, nằm dưới đáy trong tầm ngón cái. */
function PlaceCard(props: {
  table: Table
  rows: TableRows
  fields: readonly Field[]
  place: RecordPlace
  onOpen: (id: string) => void
  onClose: () => void
}) {
  const { t } = useLocale()
  const styles = useStyles()
  const { accent } = useLook()
  const act = useAct()
  const { table, rows, fields, place, onOpen, onClose } = props
  const record = useRecordAt(table, rows, place.id)
  const visit = (link: string) => void act(() => Linking.openURL(link))
  return (
    <>
      {record ? (
        <View style={styles.face}>
          <CardFace flat all={table.fields} record={record} fields={fields} onOpen={onOpen} />
        </View>
      ) : (
        <ActivityIndicator color={accent} style={styles.wait} />
      )}
      <View style={styles.shut}>
        <IconButton icon="close" label={t('common.close')} onPress={onClose} />
      </View>
      <View style={styles.acts}>
        <Button small variant="quiet" icon="route" onPress={() => visit(directionsLink(place))}>
          {t('map.directions')}
        </Button>
        <Button small variant="quiet" icon="openTab" onPress={() => visit(mapLink(place))}>
          Google Maps
        </Button>
      </View>
    </>
  )
}

/** Mỗi dòng là một ghim trên bản đồ. Bấm ghim thì hiện tấm thông tin ở dưới. */
export function MapBoard(props: {
  table: Table
  rows: TableRows
  viewId: string
  query: RowsQuery
  by: Field
  tint: Field | undefined
  fields: readonly Field[]
  onOpen: (id: string) => void
  onAdd: (cells: Record<string, CellInput>) => void
}) {
  const { t, locale } = useLocale()
  const styles = useStyles()
  const { dark } = useLook()
  const { bottom } = useSafeAreaInsets()
  const { table, rows, viewId, query, by, tint, fields, onOpen, onAdd } = props
  const { feed, key } = useFeed(table, rows, query, by.id, tint?.id)
  const { places, box, exact, loaded } = useStore(feed.store)
  const total = useStore(rows.store, (state) => state.count)
  const [selected, setSelected] = useState<RecordPlace | null>(null)
  const [many, setMany] = useState<RecordPlace[]>()
  const [hold, setHold] = useState<{ lat: number; lng: number }>()
  const [tall, setTall] = useState(0)
  const [start] = useState(() => useCameras.getState()[viewId] ?? null)

  // Dòng vừa bị xóa, bị lọc mất hoặc dời chỗ.
  const now = selected && exact ? (places.find(({ id }) => id === selected.id) ?? null) : selected
  const chosen = now?.id ?? null
  const map = useMemo<MapPage>(() => {
    const colors =
      tint &&
      Object.fromEntries(tint.choices.map(({ id, color }) => [id, `var(--s-choice-${color}-ink)`]))
    return { places, box, fitKey: key, start, colors: colors ?? null, selected: chosen }
  }, [places, box, key, start, tint, chosen])

  const hear = (message: FromBoard) => {
    if (message.type === 'look') {
      useCameras.setState({ [viewId]: message.camera })
      feed.see({ box: message.box, zoom: message.camera.zoom })
    }
    if (message.type === 'places') {
      const [first, ...others] = message.places ?? []
      setSelected(first && others.length === 0 ? first : null)
      if (others.length > 0) setMany(message.places ?? undefined)
    }
    if (message.type === 'hold' && table.level === 'edit') {
      setHold({ lat: message.lat, lng: message.lng })
    }
  }
  const missing = loaded && exact && total !== null ? total - places.length : 0
  const used =
    tint?.choices.filter(({ id }) => !exact || places.some((item) => item.tint === id)) ?? []
  return (
    <View style={styles.fill}>
      <BoardFrame
        page="map"
        parts={{ map, bottom: chosen ? tall + bottom + 12 : bottom }}
        onMessage={hear}
      />
      <View style={[styles.low, { bottom: bottom + 12 }]}>
        {now ? (
          <View
            style={styles.card}
            onLayout={({ nativeEvent }) => setTall(nativeEvent.layout.height)}
          >
            <PlaceCard
              key={now.id}
              table={table}
              rows={rows}
              fields={fields}
              place={now}
              onOpen={onOpen}
              onClose={() => setSelected(null)}
            />
          </View>
        ) : (
          <View style={styles.legend}>
            {used.map(({ id, name, color }) => (
              <View key={id} style={styles.chip}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: CHOICE_TONES[color][dark ? 'dark' : 'light'][0] },
                  ]}
                />
                <Txt size={13}>{name}</Txt>
              </View>
            ))}
            {missing > 0 && (
              <View style={styles.chip}>
                <Txt size={13} tone="muted">
                  {t('map.noPlace', { count: formatNumber(missing, locale) })}
                </Txt>
              </View>
            )}
          </View>
        )}
      </View>
      {many && (
        <Sheet
          title={t('data.groupCount', { count: formatNumber(many.length, locale) })}
          onClose={() => setMany(undefined)}
        >
          {many
            .toSorted((a, b) => a.title.localeCompare(b.title, locale, { numeric: true }))
            .map((place) => (
              <Press
                key={place.id}
                style={styles.row}
                onPress={() => {
                  setMany(undefined)
                  setSelected(place)
                }}
              >
                <Txt numberOfLines={1}>{place.title || t('data.unnamed')}</Txt>
              </Press>
            ))}
        </Sheet>
      )}
      {hold && (
        <Sheet onClose={() => setHold(undefined)}>
          <ActionRow
            icon="plus"
            label={t('map.addHere')}
            onPress={() => {
              setHold(undefined)
              onAdd({ [by.id]: formatLocation(hold) })
            }}
          />
        </Sheet>
      )}
    </View>
  )
}
