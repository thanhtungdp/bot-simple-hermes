import type { MapCamera } from '@simple/chat-core'
import type { MapBox } from '@simple/contracts'
import * as maplibre from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { useLocale } from '../../app/locale'
import { MAX_ZOOM } from './clusters'
import { workerUrl } from './map-worker'
import { namedIslands, SEA_NAMES } from './sea-names'

maplibre.setWorkerUrl(workerUrl)

/** Bản đồ nền của OpenFreeMap: dùng thương mại được, không cần khóa, dữ liệu của OpenStreetMap. */
const STYLES = {
  light: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://tiles.openfreemap.org/styles/dark',
}

export type Camera = MapCamera

/** Tên đường, tên nơi hiện bằng ngôn ngữ của người dùng nếu có. */
const inLanguage =
  (locale: string) =>
  (
    _old: maplibre.StyleSpecification | undefined,
    style: maplibre.StyleSpecification,
  ): maplibre.StyleSpecification => {
    const name: maplibre.ExpressionSpecification = [
      'coalesce',
      ['get', `name:${locale}`],
      ['get', 'name:latin'],
      ['get', 'name'],
    ]
    const text: maplibre.ExpressionSpecification =
      locale === 'vi' ? ['case', ['within', SEA_NAMES.area], '', name] : name
    const layers = style.layers.map((layer) => {
      if (layer.type !== 'symbol') return layer
      const field = layer.layout?.['text-field']
      if (!field || !JSON.stringify(field).includes('name')) return layer
      return { ...layer, layout: { ...layer.layout, 'text-field': text } }
    })
    return locale === 'vi' ? namedIslands({ ...style, layers }) : { ...style, layers }
  }

export function paintMap(map: maplibre.Map, dark: boolean, locale: string) {
  map.setStyle(dark ? STYLES.dark : STYLES.light, { transformStyle: inLanguage(locale) })
}

const NARROW = 600
const SOURCE_MS = 5000

/** Thu dòng ghi nguồn về nút chữ i, bấm vào vẫn mở ra được. */
const foldSource = (container: HTMLElement) => {
  const source = container.querySelector('.maplibregl-ctrl-attrib')
  source?.classList.remove('maplibregl-compact-show')
  source?.removeAttribute('open')
}

/** Máy không vẽ được đồ họa thì hàm này ném lỗi. */
export function createMap(
  container: HTMLElement,
  start: Camera,
  t: ReturnType<typeof useLocale>['t'],
): maplibre.Map {
  const map = new maplibre.Map({
    container,
    center: [start.lng, start.lat],
    zoom: start.zoom,
    maxZoom: MAX_ZOOM,
    attributionControl: false,
    // Bản đồ để xem vị trí, xoay và nghiêng chỉ làm người dùng lạc hướng.
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    fadeDuration: 150,
    locale: {
      'Map.Title': t('data.view.map'),
      'Marker.Title': t('map.pin'),
      'NavigationControl.ZoomIn': t('chart.zoomIn'),
      'NavigationControl.ZoomOut': t('chart.zoomOut'),
      'AttributionControl.ToggleAttribution': t('map.source'),
    },
  })
  // Màn hẹp thì phần dưới dành cho chú thích màu và tấm thông tin.
  const narrow = container.clientWidth < NARROW
  map.addControl(
    new maplibre.AttributionControl({ compact: true }),
    narrow ? 'top-left' : 'bottom-right',
  )
  if (narrow) map.once('idle', () => window.setTimeout(foldSource, SOURCE_MS, container))
  map.touchZoomRotate.disableRotation()
  map.keyboard.disableRotation()
  return map
}

export const boxOfMap = (map: maplibre.Map): MapBox => {
  const bounds = map.getBounds()
  return {
    south: Math.max(-90, bounds.getSouth()),
    west: bounds.getWest(),
    north: Math.min(90, bounds.getNorth()),
    east: bounds.getEast(),
  }
}

export const cameraOf = (map: maplibre.Map): Camera => {
  const { lat, lng } = map.getCenter()
  return { lat, lng, zoom: map.getZoom() }
}

/** Đưa cả khung vào tầm nhìn, chừa chỗ cho ghim và các nút. */
export function fitMap(
  map: maplibre.Map,
  box: MapBox,
  options: { animate?: boolean; maxZoom?: number } = {},
) {
  const { clientWidth, clientHeight } = map.getContainer()
  const padding = Math.min(72, clientWidth / 6, clientHeight / 6)
  map.fitBounds([box.west, box.south, box.east, box.north], {
    padding,
    maxZoom: options.maxZoom ?? 15,
    animate: options.animate ?? true,
    duration: 550,
  })
}

export { maplibre }
