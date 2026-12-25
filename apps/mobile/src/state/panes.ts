import { useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFold } from '../../modules/fold'

/** Từ bề rộng này thì đủ chỗ cho danh sách và khung chat nằm cạnh nhau. */
const TWO_PANES = 600
const LIST_MIN = 260
const LIST_MAX = 380
const LIST_SHARE = 0.38

export interface Panes {
  wide: boolean
  /** Bề rộng cột danh sách. */
  list: number
  /** Khoảng trống nằm dưới bản lề, không đặt gì vào đó. */
  gap: number
}

/**
 * Z Fold và iPhone Duo mở ra, máy tính bảng, hoặc xoay ngang: hai cột. Máy có bản lề che mất một
 * dải, hoặc đang gập nửa chừng, thì chia đúng tại bản lề để không có gì bị cắt đôi.
 */
export function usePanes(): Panes {
  const { width } = useWindowDimensions()
  const { left, right } = useSafeAreaInsets()
  const fold = useFold()
  const wide = width >= TWO_PANES
  if (wide && fold?.vertical && fold.separating && fold.left >= LIST_MIN) {
    return { wide, list: fold.left, gap: fold.right - fold.left }
  }
  const share = (width - left - right) * LIST_SHARE
  return { wide, list: left + Math.min(LIST_MAX, Math.max(LIST_MIN, share)), gap: 0 }
}
