import { useEffect, useState } from 'react'
import { KeyboardController, KeyboardEvents } from 'react-native-keyboard-controller'

const current = () => (KeyboardController.isVisible() ? KeyboardController.state().height : 0)

/**
 * Chiều cao bàn phím, chỉ đổi khi bàn phím đã đứng yên. `useKeyboardState` đổi ngay từ đầu nhịp trượt, nên React phải
 * dàn lại trang giữa lúc đang chuyển động.
 */
export function useKeyboardHeight() {
  const [height, setHeight] = useState(current)
  useEffect(() => {
    const shown = KeyboardEvents.addListener('keyboardDidShow', (event) => setHeight(event.height))
    const hidden = KeyboardEvents.addListener('keyboardDidHide', () => setHeight(0))
    return () => {
      shown.remove()
      hidden.remove()
    }
  }, [])
  return height
}
