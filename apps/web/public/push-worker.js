/** Phần nhận thông báo, được nạp vào service worker do Workbox sinh ra. */

/** Safari thu quyền nếu có lần nhận mà không hiện thông báo, nên ở đó luôn phải hiện. */
const MUST_SHOW = /AppleWebKit/.test(navigator.userAgent) && !/Chrome\//.test(navigator.userAgent)

const ANSWER_MS = 300

const openWindows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true })

/** Hỏi chính app, vì `client.url` không đổi khi app tự chuyển màn hình. */
const isWatching = (client, url) =>
  new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = ({ data }) => resolve(data === true)
    setTimeout(resolve, ANSWER_MS, false)
    client.postMessage({ type: 'watching', url }, [port2])
  })

async function show({ title, body, url, tag }) {
  if (!MUST_SHOW) {
    const visible = (await openWindows()).filter((client) => client.visibilityState === 'visible')
    const answers = await Promise.all(visible.map((client) => isWatching(client, url)))
    if (answers.includes(true)) return
  }
  await self.registration.showNotification(title, {
    body,
    tag,
    renotify: true,
    icon: '/icons/192.png',
    badge: '/icons/badge.png',
    data: { url },
  })
}

async function open(url) {
  const [client] = await openWindows()
  if (!client) return self.clients.openWindow(url)
  client.postMessage({ type: 'open', url })
  return client.focus()
}

self.addEventListener('push', (event) => event.waitUntil(show(event.data.json())))

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(open(event.notification.data.url))
})
