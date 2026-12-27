import '../app-page/app-page.css'
import type { MapPage } from '@simple/chat-core'
import { formatNumber } from '@simple/contracts/table-values'
import { useStore } from 'zustand'
import { useLocale } from '../app/locale'
import PickMap from '../features/map/pick-map'
import { PlaceMap } from '../features/map/place-map'
import { board, openBoard, post } from './board'

const PLAIN = 'var(--s-accent)'

function Places({ map, bottom }: { map: MapPage; bottom: number }) {
  const { t, locale } = useLocale()
  const { places, box, fitKey, start, colors, selected } = map
  return (
    <PlaceMap
      places={places}
      box={box}
      fitKey={fitKey}
      start={start ?? undefined}
      bottom={bottom}
      pinched
      selected={selected ?? undefined}
      lookKey={JSON.stringify(colors)}
      lookOf={({ place, count }) => ({
        text: formatNumber(count, locale),
        title: place?.title ?? '',
        label: place
          ? place.title || t('data.unnamed')
          : t('data.groupCount', { count: formatNumber(count, locale) }),
        color: colors ? (colors[place?.tint ?? ''] ?? 'var(--s-muted)') : PLAIN,
      })}
      onLook={({ box: seen }, camera) => post({ type: 'look', box: seen, camera })}
      onHold={({ lat, lng }) => {
        navigator.vibrate(8)
        post({ type: 'hold', lat, lng })
      }}
      opened={undefined}
      onOpen={(opened) => post({ type: 'places', places: opened?.places ?? null })}
      popup={null}
    />
  )
}

function MapApp() {
  const { map, pick, bottom = 0 } = useStore(board)
  if (map) return <Places map={map} bottom={bottom} />
  if (!pick) return null
  return (
    <PickMap editable value={pick.value} onPick={(spot) => post({ type: 'picked', ...spot })} />
  )
}

openBoard(<MapApp />)
