import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { assertPublicHost, isAllowlisted, publicOnlyLookup } from './network-guard'

const TIMEOUT_MS = 15_000

export interface SendRequest {
  url: string
  headers: Record<string, string>
  body: string
  allowInternal: readonly string[]
}

/** Trả về mã trạng thái. Không đi theo chuyển hướng, không đọc nội dung bên nhận gửi lại. */
export function sendWebhook(input: SendRequest): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = new URL(input.url)
    const internalAllowed = isAllowlisted(url, input.allowInternal)
    if (!internalAllowed) assertPublicHost(url)

    const send = url.protocol === 'https:' ? httpsRequest : httpRequest
    const request = send(
      url,
      {
        method: 'POST',
        agent: false,
        signal: AbortSignal.timeout(TIMEOUT_MS),
        lookup: internalAllowed ? undefined : publicOnlyLookup,
        headers: { ...input.headers, 'content-length': Buffer.byteLength(input.body) },
      },
      (response) => {
        resolve(response.statusCode ?? 0)
        response.destroy()
      },
    )
    request.on('error', reject)
    request.end(input.body)
  })
}
