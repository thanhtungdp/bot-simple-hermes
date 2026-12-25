import { api } from '@simple/chat-core'
import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'

/** Phải trùng với tên kênh mà máy chủ gửi tới, nếu không Android sẽ không hiện thông báo. */
const CHANNEL = 'messages'
const CHOICE = 'simple.push'

export type PushState = 'on' | 'off' | 'blocked' | 'notReady'

/** Người dùng tự tắt trong app thì không tự bật lại. */
const turnedOff = () => localStorage.getItem(CHOICE) === 'off'

/** Mã nhận thông báo của máy này. Rỗng khi bản app chưa gắn Firebase hoặc máy không có dịch vụ Google. */
async function deviceToken(): Promise<string | undefined> {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId
  if (!projectId) return undefined
  try {
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data
  } catch {
    return undefined
  }
}

/** Bật thông báo và báo cho máy chủ biết. `ask` là được phép hiện hộp xin quyền. */
export async function turnOnPush(channelName: string, ask: boolean): Promise<PushState> {
  // Android chỉ hỏi quyền sau khi app đã có ít nhất một kênh thông báo.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: channelName,
      importance: Notifications.AndroidImportance.HIGH,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    })
  }
  const token = await deviceToken()
  if (!token) return 'notReady'
  let permission = await Notifications.getPermissionsAsync()
  if (!permission.granted && permission.canAskAgain && ask) {
    permission = await Notifications.requestPermissionsAsync()
    // Đã hỏi một lần rồi thì những lần mở app sau không hỏi nữa.
    if (!permission.granted) localStorage.setItem(CHOICE, 'asked')
  }
  if (!permission.granted) return permission.canAskAgain ? 'off' : 'blocked'
  await api.registerDevice({ token, platform: Platform.OS === 'ios' ? 'ios' : 'android' })
  localStorage.setItem(CHOICE, 'on')
  return 'on'
}

export async function turnOffPush(): Promise<PushState> {
  await api.unsubscribePush()
  localStorage.setItem(CHOICE, 'off')
  return 'off'
}

/** Mở app thì đăng ký lại, vì mã nhận có thể đã đổi. Chỉ xin quyền một lần, lúc mới cài. */
export async function resumePush(channelName: string): Promise<PushState> {
  if (turnedOff()) return 'off'
  return turnOnPush(channelName, localStorage.getItem(CHOICE) === null)
}

type Shown = Pick<Notifications.NotificationRequest, 'identifier' | 'content'>

/**
 * Đường dẫn mà thông báo sẽ mở. Khi app đang đóng, Android tự hiện thông báo và chỉ giữ lại nhãn,
 * nằm trong mã của thông báo.
 */
export function urlOf({ identifier, content }: Shown): string {
  const { url } = content.data ?? {}
  if (typeof url === 'string') return url
  const tag = /[?&]tag=([^&]*)/.exec(identifier)?.[1]
  return tag ? decodeURIComponent(tag) : identifier
}

/** Dọn các thông báo của những nơi đã xem. */
export async function clearPushes(seen: (url: string) => boolean) {
  const shown = await Notifications.getPresentedNotificationsAsync()
  await Promise.all(
    shown
      .filter(({ request }) => seen(urlOf(request)))
      .map(({ request }) => Notifications.dismissNotificationAsync(request.identifier)),
  )
}

/** Đang mở đúng nơi có tin thì không hiện thông báo nữa. */
export function muteWhileViewing(viewing: (url: string) => boolean) {
  Notifications.setNotificationHandler({
    handleNotification: async ({ request }) => {
      const show = !viewing(urlOf(request))
      return {
        shouldShowBanner: show,
        shouldShowList: show,
        shouldPlaySound: show,
        shouldSetBadge: false,
      }
    },
  })
}

/** Gọi `open` khi người dùng bấm vào một thông báo, kể cả lần bấm đã mở app lên. */
export function onPushTap(open: (url: string) => void): () => void {
  const answer = (response: Notifications.NotificationResponse | null) => {
    if (!response) return
    Notifications.clearLastNotificationResponse()
    open(urlOf(response.notification.request))
  }
  answer(Notifications.getLastNotificationResponse())
  const listener = Notifications.addNotificationResponseReceivedListener(answer)
  return () => listener.remove()
}
