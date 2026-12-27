import { Asset } from 'expo-asset'
import { useEffect, useState } from 'react'

/** Sinh ra bằng `pnpm --filter @simple/web build:chart`, không nằm trong kho mã. */
const PAGE = require('../../../assets/web/chart.html')

/** Địa chỉ của trang sơ đồ ngay trong máy. */
export function usePageFile() {
  const [uri, setUri] = useState<string>()
  useEffect(() => {
    let live = true
    Asset.fromModule(PAGE)
      .downloadAsync()
      .then(({ localUri, uri: remote }) => live && setUri(localUri ?? remote))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])
  return uri
}
