import type { StyleSpecification } from 'maplibre-gl'

/**
 * Dữ liệu OpenStreetMap ghi các đảo ở Hoàng Sa và Trường Sa bằng tên phiên âm tiếng Trung. Bản tiếng Việt
 * bỏ các nhãn đó và ghi tên tiếng Việt của hai quần đảo.
 */
type Ring = [number, number][]
const boxRing = (west: number, south: number, east: number, north: number): Ring => [
  [west, south],
  [east, south],
  [east, north],
  [west, north],
  [west, south],
]
export const SEA_NAMES = {
  area: {
    type: 'MultiPolygon' as const,
    coordinates: [[boxRing(110.8, 15.4, 113.2, 17.4)], [boxRing(111.2, 6.8, 116.6, 11.9)]],
  },
  islands: [
    { name: 'Quần đảo Hoàng Sa', at: [111.9, 16.45] },
    { name: 'Quần đảo Trường Sa', at: [113.9, 9.9] },
  ],
}

export function namedIslands(style: StyleSpecification): StyleSpecification {
  const layers = style.layers.flatMap((layer) =>
    layer.type === 'symbol' ? [layer.layout?.['text-font']] : [],
  )
  const font = layers.find((item): item is string[] => Array.isArray(item) && item.length === 1)
  if (!font || !style.glyphs) return style
  return {
    ...style,
    sources: {
      ...style.sources,
      islands: {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: SEA_NAMES.islands.map(({ name, at }) => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: at },
            properties: { name },
          })),
        },
      },
    },
    layers: [
      ...style.layers,
      {
        id: 'islands',
        type: 'symbol',
        source: 'islands',
        minzoom: 3.5,
        layout: {
          'text-field': ['get', 'name'],
          'text-font': font,
          'text-size': 13,
          'text-max-width': 7,
        },
        paint: {
          'text-color': 'hsl(215, 45%, 32%)',
          'text-halo-color': 'hsla(0, 0%, 100%, 0.85)',
          'text-halo-width': 1.2,
        },
      },
    ],
  }
}
