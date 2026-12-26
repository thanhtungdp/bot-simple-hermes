import type { ImportReply, ImportSheet } from './import.worker'

/** Đọc file ở luồng riêng để màn hình không đứng. */
export function readImportFile(file: File): Promise<ImportSheet[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./import.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<ImportReply>) => {
      worker.terminate()
      if ('error' in data) reject(new Error(data.error))
      else resolve(data.sheets.filter(({ rows }) => rows.length > 0))
    }
    worker.onerror = (event) => {
      worker.terminate()
      reject(new Error(event.message))
    }
    worker.postMessage(file)
  })
}
