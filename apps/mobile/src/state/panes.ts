import { useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFold } from '../../modules/fold'

/** Từ bề rộng này thì đủ chỗ cho danh sách và khung chat nằm cạnh nhau. */
const TWO_PANES = 600
/** Cầm dọc thì chỉ máy tính bảng mới chia hai cột. */
const TWO_PANES_UPRIGHT = 800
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
 * Máy gập mở ra và cầm ngang, máy tính bảng, hoặc điện thoại xoay ngang: hai cột. Máy gập mở ra mà
 * cầm dọc thì vẫn một cột như lúc gập, kể cả khi đang gập nửa chừng. Máy có bản lề che mất một dải thì
 * luôn chia đúng tại bản lề để không có gì bị cắt đôi.
 */
export function usePanes(): Panes {
  const { width, height } = useWindowDimensions()
  const { left, right } = useSafeAreaInsets()
  const fold = useFold()
  const hidden = fold?.vertical ? fold.right - fold.left : 0
  const upright = height > width && hidden === 0
  const wide = upright ? !fold && width >= TWO_PANES_UPRIGHT : width >= TWO_PANES
  if (wide && fold?.vertical && fold.separating && fold.left >= LIST_MIN) {
    return { wide, list: fold.left, gap: hidden }
  }
  const share = (width - left - right) * LIST_SHARE
  return { wide, list: left + Math.min(LIST_MAX, Math.max(LIST_MIN, share)), gap: 0 }
}
