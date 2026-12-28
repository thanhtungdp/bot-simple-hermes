import { createContext, useContext } from 'react'

export interface PaneInfo {
  /** Câu trả lời trải rộng, không bong bóng. */
  wide: boolean
  /** Khung đang chọn. Chỉ khung này nghe theo địa chỉ trang và nhận con trỏ. */
  active: boolean
}

export const PaneContext = createContext<PaneInfo>({ wide: false, active: true })
export const usePane = () => useContext(PaneContext)
