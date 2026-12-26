import type { GestureType } from 'react-native-gesture-handler'
import { makeMutable } from 'react-native-reanimated'

/** Trang đang mở và trang ngay dưới nó. `able` là trang này có vuốt để quay lại được không. */
export interface Pair {
  top: string
  below: string
  able: boolean
}

export const NOBODY: Pair = { top: '', below: '', able: false }

/** Cặp trang hiện tại, cập nhật mỗi khi đổi trang. */
export const here = makeMutable<Pair>(NOBODY)
/** Cặp trang đang được kéo. Giữ lại sau khi quay về, vì trang vừa đi còn hiện thêm vài khung hình. */
export const moving = makeMutable<Pair>(NOBODY)
/** 0 là trang trên còn nằm yên, 1 là đã ra hẳn khỏi màn hình. */
export const progress = makeMutable(0)
export const width = makeMutable(0)

/** Cử chỉ quay lại, để vùng tự cuộn ngang xin giữ riêng cú vuốt của nó. */
export const backGesture: { current: GestureType | undefined } = { current: undefined }
