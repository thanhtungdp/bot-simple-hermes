import { api } from '@simple/chat-core'

export type PushState =
  /** Chưa cài app vào Màn hình chính trên iPhone hoặc iPad. */
  'install' | 'insecure' | 'unsupported' | 'denied' | 'off' | 'on'

const CHOICE = 'simple.push'

/** Nhớ theo người, để ai đăng nhập sau trên máy dùng chung không tự nhận thông báo. */
const wanted = (userId: string) => localStorage.getItem(CHOICE) === userId

const isAppleMobile = () =>
  /iPhone|iPad/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

const isSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export function pushState(userId: string): PushState {
  if (!window.isSecureContext) return 'insecure'
  if (!isSupported()) return isAppleMobile() ? 'install' : 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  return Notification.permission === 'granted' && wanted(userId) ? 'on' : 'off'
}

const base64url = (buffer: ArrayBuffer | null) =>
  btoa(String.fromCharCode(...new Uint8Array(buffer ?? new ArrayBuffer(0))))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

/** Khóa của máy chủ đổi thì đăng ký cũ vô dụng, phải tạo lại. */
async function register() {
  const { pushManager } = await navigator.serviceWorker.ready
  const { publicKey } = await api.pushKey()
  let subscription = await pushManager.getSubscription()
  if (subscription && base64url(subscription.options.applicationServerKey) !== publicKey) {
    await subscription.unsubscribe()
    subscription = null
  }
  subscription ??= await pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: publicKey,
  })
  await api.subscribePush({
    endpoint: subscription.endpoint,
    p256dh: base64url(subscription.getKey('p256dh')),
    auth: base64url(subscription.getKey('auth')),
  })
}

/** Phải gọi ngay trong cú bấm của người dùng, nếu không trình duyệt không hỏi quyền. */
export async function enablePush(userId: string): Promise<PushState> {
  if ((await Notification.requestPermission()) === 'granted') {
    await register()
    localStorage.setItem(CHOICE, userId)
  }
  return pushState(userId)
}

export async function disablePush() {
  await api.unsubscribePush()
  localStorage.removeItem(CHOICE)
}

/** Mỗi lần mở app: phiên đăng nhập hoặc địa chỉ nhận có thể đã đổi. */
export async function refreshPush(userId: string) {
  if (pushState(userId) === 'on') await register()
}

/** Đã mở cuộc trò chuyện thì thông báo cũ của nó không còn ích gì. */
export async function clearNotifications(tag: string) {
  if (!isSupported()) return
  const registration = await navigator.serviceWorker.getRegistration()
  for (const notification of (await registration?.getNotifications({ tag })) ?? []) {
    notification.close()
  }
}
