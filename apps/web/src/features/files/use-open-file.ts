import { type GalleryItem, gallery } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { useCallback, useRef } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'

const PARAM = 'file'

/** Phần còn lại của địa chỉ cho biết đang mở dòng nào, cách xem nào, nên phải giữ nguyên. */
const withFile = (params: URLSearchParams, id: string | null) => {
  const next = new URLSearchParams(params)
  if (id) next.set(PARAM, id)
  else next.delete(PARAM)
  return { search: next.toString() }
}

function useShow() {
  const navigate = useNavigate()
  const latest = useRef(navigate)
  latest.current = navigate
  return useCallback((id: string) => {
    // Bấm vào file ở khung khác thì khung đó vừa được chọn, màn hình chưa kịp vẽ lại. Địa chỉ của
    // trình duyệt thì đã đúng rồi.
    const { pathname, search } = window.location
    const next = withFile(new URLSearchParams(search), id)
    void latest.current({ pathname, ...next }, { state: { fromChat: true } })
  }, [])
}

/** File đang xem nằm trong địa chỉ trang, nên nút quay lại của điện thoại sẽ đóng nó. */
export function useOpenFile() {
  const show = useShow()
  /** `among` là danh sách đang xem, để lướt sang file bên cạnh và nhảy về đúng tin. */
  return useCallback(
    (id: string, among: GalleryItem[] = []) => {
      gallery.setState({ items: among, loose: [] })
      show(id)
    },
    [show],
  )
}

/** Mở file không nằm trong tin nào, như file trong ô của bảng dữ liệu. */
export function useOpenLoose() {
  const show = useShow()
  return useCallback(
    (id: string, loose: FileInfo[]) => {
      gallery.setState({ items: [], loose })
      show(id)
    },
    [show],
  )
}

export function useOpenedFile() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { state } = useLocation()
  return {
    id: params.get(PARAM),
    /** Chuyển qua file khác trong cùng tin mà không thêm bước quay lại. */
    show: (id: string) => void navigate(withFile(params, id), { replace: true, state }),
    close: () => {
      if (state?.fromChat) void navigate(-1)
      else void navigate(withFile(params, null), { replace: true })
    },
  }
}
