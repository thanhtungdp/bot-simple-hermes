import { type GalleryItem, gallery } from '@simple/chat-core'
import { useCallback, useRef } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'

const PARAM = 'file'

/** File đang xem nằm trong địa chỉ trang, nên nút quay lại của điện thoại sẽ đóng nó. */
export function useOpenFile() {
  const navigate = useNavigate()
  const latest = useRef(navigate)
  latest.current = navigate
  /** `among` là danh sách đang xem, để lướt sang file bên cạnh và nhảy về đúng tin. */
  return useCallback((id: string, among: GalleryItem[] = []) => {
    gallery.setState({ items: among })
    void latest.current({ search: `?${PARAM}=${id}` }, { state: { fromChat: true } })
  }, [])
}

export function useOpenedFile() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { state } = useLocation()
  return {
    id: params.get(PARAM),
    /** Chuyển qua file khác trong cùng tin mà không thêm bước quay lại. */
    show: (id: string) => void navigate({ search: `?${PARAM}=${id}` }, { replace: true, state }),
    close: () => {
      if (state?.fromChat) void navigate(-1)
      else void navigate({ search: '' }, { replace: true })
    },
  }
}
