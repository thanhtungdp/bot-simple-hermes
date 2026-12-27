import { Asset } from 'expo-asset'
import { useEffect, useState } from 'react'

/** Sinh ra bằng `pnpm --filter @simple/web build:pages`, không nằm trong kho mã. */
const PAGES = {
  chart: require('../../assets/web/chart.html'),
  map: require('../../assets/web/map.html'),
  gantt: require('../../assets/web/gantt.html'),
}
export type PageName = keyof typeof PAGES

/** Địa chỉ của một trang nhúng ngay trong máy. */
export function usePageFile(name: PageName) {
  const [uri, setUri] = useState<string>()
  useEffect(() => {
    let live = true
    Asset.fromModule(PAGES[name])
      .downloadAsync()
      .then(({ localUri, uri: remote }) => live && setUri(localUri ?? remote))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [name])
  return uri
}
