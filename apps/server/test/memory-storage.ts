import { Readable } from 'node:stream'
import { buffer } from 'node:stream/consumers'
import type { Storage } from '../src/platform/storage'

/** Kho file trong bộ nhớ, giữ đúng cách trả lời của kho S3. */
export function createMemoryStorage(): Storage & { keys: () => string[] } {
  const objects = new Map<string, Buffer>()
  return {
    keys: () => [...objects.keys()],
    put: async (key, body, size) => {
      const data = Buffer.isBuffer(body) ? body : await buffer(body)
      if (data.length !== size) throw new Error('Sai kích thước')
      objects.set(key, data)
    },
    get: async (key, range) => {
      const data = objects.get(key)
      if (!data) return undefined
      const [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(range ?? '') ?? []
      if (from === undefined) return { body: Readable.from([data]), size: data.length }
      const end = Math.min(to ? Number(to) : data.length - 1, data.length - 1)
      const part = data.subarray(Number(from), end + 1)
      return {
        body: Readable.from([part]),
        size: part.length,
        contentRange: `bytes ${from}-${end}/${data.length}`,
      }
    },
    list: async function* () {
      for (const [key, data] of objects) yield { key, size: data.length }
    },
    delete: async (key) => void objects.delete(key),
  }
}
