import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useMe } from '../../app/session'
import { clearNotifications, refreshPush } from '../../lib/push'

/** Nối thông báo của hệ điều hành với app: bấm thì mở đúng chỗ, đã mở thì dọn thông báo cũ. */
export function usePushBridge() {
  const { id } = useMe()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  useEffect(() => {
    // Mất mạng hoặc trình duyệt từ chối thì lần mở app sau thử lại.
    refreshPush(id).catch(() => {})
  }, [id])

  useEffect(() => {
    const worker = navigator.serviceWorker
    if (!worker) return
    const answer = ({ data, ports }: MessageEvent) => {
      if (data?.type === 'open') navigate(data.url)
      if (data?.type === 'watching') ports[0]?.postMessage(location.pathname === data.url)
    }
    worker.addEventListener('message', answer)
    return () => worker.removeEventListener('message', answer)
  }, [navigate])

  useEffect(() => {
    const clear = () => {
      if (document.visibilityState === 'visible') clearNotifications(pathname).catch(() => {})
    }
    clear()
    document.addEventListener('visibilitychange', clear)
    return () => document.removeEventListener('visibilitychange', clear)
  }, [pathname])
}
