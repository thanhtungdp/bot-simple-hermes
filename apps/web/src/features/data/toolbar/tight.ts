import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react'

/** Dưới bề ngang này thì các nút trên bảng chỉ còn icon, để luôn nằm gọn một hàng. */
const ROOMY = 840
/** Dưới mức này, như điện thoại hay máy gập cầm dọc, chỉ giữ những nút hay dùng nhất. */
const NARROW = 480

export type Room = 'narrow' | 'tight' | 'roomy'
const roomOf = (width: number): Room =>
  width < NARROW ? 'narrow' : width < ROOMY ? 'tight' : 'roomy'

/** Đo chính khung chứa bảng chứ không đo màn hình: máy gập, thanh bên và cột bên phải đều làm nó hẹp lại. */
export function useRoom() {
  const ref = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState<Room>('roomy')
  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    const measure = () => setRoom(roomOf(box.clientWidth))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [])
  return { ref, room }
}

export const RoomContext = createContext<Room>('roomy')
export const useIsTight = () => useContext(RoomContext) !== 'roomy'
export const useIsNarrow = () => useContext(RoomContext) === 'narrow'
