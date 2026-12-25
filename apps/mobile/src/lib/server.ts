import { configureTransport, NetworkError } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { createUploadTask, FileSystemUploadType } from 'expo-file-system/legacy'
import * as SecureStore from 'expo-secure-store'

const ORIGIN_KEY = 'simple.origin'
const COOKIE_KEY = 'simple.cookie'
const SESSION = /(?:__Secure-)?simple\.session_token=([^;,\s]*)/

/** Máy chủ đang dùng và phiên đăng nhập, nằm trong kho khóa của điện thoại. */
let origin = SecureStore.getItem(ORIGIN_KEY) ?? ''
let cookie = SecureStore.getItem(COOKIE_KEY) ?? ''

export const serverOrigin = () => origin

/** Máy chủ chỉ nhận yêu cầu ghi khi `origin` đúng là địa chỉ của nó. */
export const authHeaders = (): Record<string, string> => ({
  origin,
  ...(cookie && { cookie }),
})

function keepCookie(next: string) {
  if (next === cookie) return
  cookie = next
  if (next) SecureStore.setItem(COOKIE_KEY, next)
  else void SecureStore.deleteItemAsync(COOKIE_KEY)
}

export function chooseServer(next: string) {
  origin = next
  SecureStore.setItem(ORIGIN_KEY, next)
  configureTransport({ origin: next })
}

export const forgetSession = () => keepCookie('')

configureTransport({
  origin,
  headers: authHeaders,
  send: async (url, init) => {
    const response = await fetch(url, { ...init, credentials: 'omit' })
    const session = SESSION.exec(response.headers.get('set-cookie') ?? '')
    if (session) keepCookie(session[1] ? session[0] : '')
    return response
  },
  upload: async (url, file, headers, onProgress) => {
    if (!('uri' in file)) throw new NetworkError('network')
    const task = createUploadTask(
      url,
      file.uri,
      { headers, httpMethod: 'POST', uploadType: FileSystemUploadType.BINARY_CONTENT },
      ({ totalBytesSent, totalBytesExpectedToSend: total }) =>
        onProgress(total > 0 ? totalBytesSent / total : 0),
    )
    const reply = await task.uploadAsync().catch(() => undefined)
    if (!reply) throw new NetworkError('network')
    return { status: reply.status, body: parse(reply.body) }
  },
})

function parse(body: string): FileInfo | undefined {
  try {
    return JSON.parse(body)
  } catch {
    return undefined
  }
}

/** React Native cho kèm header khi mở WebSocket, khác với trình duyệt. */
type NativeSocket = new (
  url: string,
  protocols: string[],
  options: { headers: Record<string, string> },
) => WebSocket

export const openSocket = () =>
  new (WebSocket as unknown as NativeSocket)(`${origin.replace(/^http/, 'ws')}/ws`, [], {
    headers: authHeaders(),
  })
