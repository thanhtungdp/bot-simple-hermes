import type { LegendListRef } from '@legendapp/list/react-native'
import { type RefObject, useEffect, useState } from 'react'
import { KeyboardController, KeyboardEvents } from 'react-native-keyboard-controller'
import { createStore, useStore } from 'zustand'

const IOS = process.env.EXPO_OS === 'ios'
/** Đủ để máy cuộn bù xong, trước khi danh sách được phép ngắn lại. */
const SPARE_MS = 100
const current = () => (KeyboardController.isVisible() ? KeyboardController.state().height : 0)

/**
 * Bàn phím lên thì cả danh sách được nâng lên nguyên khối, nên phía trên cần thêm đúng chừng đó chỗ trống để vẫn cuộn
 * tới được tin cũ nhất. Chỉ đổi khi bàn phím đã đứng yên.
 *
 * Tin nhắn không được nhích một điểm nào. iPhone có sẵn `contentInset` cho việc này. Android phải thêm đệm rồi cuộn bù
 * trong cùng một khung hình: khoảng đệm nằm trong store để React vẽ nó chung lượt với điểm neo của danh sách. Đặt
 * khoảng trống vào phần đầu danh sách, hoặc giữ nó bằng `useState`, là tin nhắn nháy đi rồi mới về chỗ.
 *
 * Bàn phím hạ xuống thì phần bớt ở trên được chuyển tạm xuống dưới (`spare`). Danh sách mà ngắn lại ngay lúc đang ở
 * cuối thì Android tự kéo nó lên, cộng với phần cuộn bù thành lệch hai lần. Phòng ít tin thì ngược lại: danh sách tự dồn
 * tin xuống đáy và không có gì để kéo, đệm ở dưới chỉ làm tin đứng lơ lửng.
 */
export function useKeyboardRoom(list: RefObject<LegendListRef | null>, bottom: number) {
  const [store] = useState(() =>
    createStore(() => ({ room: Math.max(0, current() - bottom), spare: 0 })),
  )
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const settle = (height: number) => {
      const room = Math.max(0, height - bottom)
      const before = store.getState().room
      const change = room - before
      if (change === 0) return
      const size = list.current?.getState()
      const long = size !== undefined && size.contentLength - before >= size.scrollLength
      clearTimeout(timer)
      store.setState({ room, spare: long ? Math.max(0, -change) : 0 })
      timer = setTimeout(() => store.setState({ spare: 0 }), SPARE_MS)
      if (!IOS) list.current?.setVisibleContentAnchorOffset((offset) => offset + change)
    }
    const shown = KeyboardEvents.addListener('keyboardDidShow', ({ height }) => settle(height))
    const hidden = KeyboardEvents.addListener('keyboardDidHide', () => settle(0))
    return () => {
      clearTimeout(timer)
      store.setState({ spare: 0 })
      shown.remove()
      hidden.remove()
    }
  }, [store, list, bottom])
  const { room, spare } = useStore(store)
  return IOS
    ? { contentInset: { top: room } }
    : { contentContainerStyle: { paddingTop: room, paddingBottom: spare } }
}
