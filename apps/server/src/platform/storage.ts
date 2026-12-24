import { request as httpRequest, type IncomingHttpHeaders, type IncomingMessage } from 'node:http'
import { request as httpsRequest } from 'node:https'
import type { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { AwsV4Signer } from 'aws4fetch'
import type { Config } from './config'

export interface StoredObject {
  body: Readable
  size: number
  /** Có khi chỉ đọc một đoạn, dạng `bytes 0-99/1000`. */
  contentRange?: string
}

export interface Storage {
  put(key: string, body: Readable | Buffer, size: number, mime: string): Promise<void>
  /** `range` là giá trị của header Range. Trả về `undefined` khi không có file. */
  get(key: string, range?: string): Promise<StoredObject | undefined>
  delete(key: string): Promise<void>
}

const TIMEOUT_MS = 60_000

/** Nói chuyện với mọi kho theo chuẩn S3: Garage trong bộ cài, hoặc dịch vụ ngoài. */
export function createS3Storage(config: Config): Storage {
  const base = `${config.S3_ENDPOINT}/${config.S3_BUCKET}`

  const send = async (
    method: 'GET' | 'PUT' | 'DELETE',
    key: string,
    headers: Record<string, string> = {},
    body?: Readable | Buffer,
  ): Promise<IncomingMessage> => {
    const signed = await new AwsV4Signer({
      method,
      url: `${base}/${key}`,
      headers: { ...headers, 'x-amz-content-sha256': 'UNSIGNED-PAYLOAD' },
      service: 's3',
      region: config.S3_REGION,
      accessKeyId: config.S3_ACCESS_KEY,
      secretAccessKey: config.S3_SECRET_KEY,
    }).sign()
    const open = signed.url.protocol === 'https:' ? httpsRequest : httpRequest
    const request = open(signed.url, {
      method,
      headers: Object.fromEntries(signed.headers),
      timeout: TIMEOUT_MS,
    })
    request.on('timeout', () => request.destroy(new Error('Kho file không trả lời')))
    const response = new Promise<IncomingMessage>((resolve, reject) => {
      request.on('response', resolve)
      request.on('error', reject)
    })
    if (body === undefined || Buffer.isBuffer(body)) request.end(body)
    else await Promise.all([pipeline(body, request), response])
    return response
  }

  const expect = async (response: IncomingMessage, action: string) => {
    response.resume()
    if ((response.statusCode ?? 500) >= 300) {
      throw new Error(`Kho file từ chối ${action}: mã ${response.statusCode}`)
    }
  }
  const sizeOf = (headers: IncomingHttpHeaders) => Number(headers['content-length'] ?? 0)

  return {
    async put(key, body, size, mime) {
      const headers = { 'content-length': String(size), 'content-type': mime }
      await expect(await send('PUT', key, headers, body), 'lưu')
    },
    async get(key, range) {
      const response = await send('GET', key, range ? { range } : {})
      if (response.statusCode === 404) {
        response.resume()
        return undefined
      }
      if (![200, 206].includes(response.statusCode ?? 500)) await expect(response, 'đọc')
      return {
        body: response,
        size: sizeOf(response.headers),
        contentRange: response.headers['content-range'],
      }
    },
    async delete(key) {
      const response = await send('DELETE', key)
      if (response.statusCode === 404) response.resume()
      else await expect(response, 'xóa')
    },
  }
}
