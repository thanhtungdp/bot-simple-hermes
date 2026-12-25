import { createReadStream, createWriteStream } from 'node:fs'
import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { pipeline } from 'node:stream/promises'
import type { Storage } from '../../../platform/storage'

/** Kho file giữ nguyên nội dung sau khi lưu, nên các bản sao lưu dùng chung một bản sao của mỗi file. */
const PARALLEL = 4
const DRAFT = '.tmp'
/** Tên file do app đặt. Chặn mọi tên có thể trỏ ra ngoài thư mục sao lưu. */
const SAFE_KEY = /^[\w-]+(\/[\w-]+)+$/

const sizeOf = async (path: string) => (await stat(path).catch(() => undefined))?.size

async function each<T>(items: T[], work: (item: T) => Promise<void>) {
  const queue = [...items]
  const lane = async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item)
  }
  await Promise.all(Array.from({ length: PARALLEL }, lane))
}

/** Chép những file chưa có. Trả về tên và tổng dung lượng của mọi file đang nằm trong kho. */
export async function copyToPool(storage: Storage, pool: string) {
  const objects: { key: string; size: number }[] = []
  for await (const object of storage.list()) if (SAFE_KEY.test(object.key)) objects.push(object)
  const kept: typeof objects = []
  await each(objects, async (object) => {
    const target = join(pool, object.key)
    if ((await sizeOf(target)) !== object.size) {
      const source = await storage.get(object.key)
      // File vừa bị xóa trong lúc sao lưu.
      if (!source) return
      await mkdir(dirname(target), { recursive: true })
      await pipeline(source.body, createWriteStream(target + DRAFT, { mode: 0o600 }))
      await rename(target + DRAFT, target)
    }
    kept.push(object)
  })
  return { keys: kept.map(({ key }) => key), bytes: kept.reduce((sum, { size }) => sum + size, 0) }
}

/** Kiểm tra trước khi thay dữ liệu, để bản sao lưu chép thiếu file không ghi đè nửa chừng. */
export async function assertInPool(pool: string, keys: string[]) {
  await each(keys, async (key) => {
    if (SAFE_KEY.test(key) && (await sizeOf(join(pool, key))) === undefined) {
      throw new Error('Bản sao lưu thiếu file')
    }
  })
}

/** Đưa lại vào kho những file đang thiếu. */
export async function returnFromPool(storage: Storage, pool: string, keys: string[]) {
  const present = new Set<string>()
  for await (const { key } of storage.list()) present.add(key)
  const missing = keys.filter((key) => SAFE_KEY.test(key) && !present.has(key))
  await each(missing, async (key) => {
    const path = join(pool, key)
    const size = await sizeOf(path)
    if (size === undefined) throw new Error('Bản sao lưu thiếu file')
    // Loại nội dung luôn lấy từ cơ sở dữ liệu, kho không cần biết.
    await storage.put(key, createReadStream(path), size, 'application/octet-stream')
  })
}

/** Xóa các file không còn bản sao lưu nào cần tới. */
export async function prunePool(pool: string, needed: ReadonlySet<string>) {
  const entries = await readdir(pool, { recursive: true, withFileTypes: true }).catch(() => [])
  for (const entry of entries) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    if (!needed.has(relative(pool, path))) await rm(path, { force: true })
  }
}
