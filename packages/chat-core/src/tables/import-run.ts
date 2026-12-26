import type { RecordImported } from '@simple/contracts'
import { MAX_RECORDS_PER_CALL } from '@simple/contracts/table-values'
import { ApiError } from '../api'
import { NetworkError } from '../transport'
import { dataApi } from './api'
import type { ImportRow } from './import-plan'

/** Máy chủ nhận tối đa 1 MB mỗi lần. Chữ có dấu chiếm tới 3 byte nên đếm theo byte. */
const MAX_BYTES = 800_000
const MAX_ISSUES = 200
const TRIES = 5

export interface ImportIssue {
  line: number
  field: string
  message: string
}
export interface ImportProgress {
  sent: number
  created: number
  updated: number
  skipped: number
  issues: ImportIssue[]
}
export type ImportSend = (body: {
  tableId: string
  keyField?: string
  records: ImportRow['fields'][]
  idempotencyKey: string
}) => Promise<RecordImported>

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
/** Mạng chập chờn hoặc gửi quá nhanh thì chờ rồi gửi lại được, lỗi khác thì không. */
const isPassing = (error: unknown) =>
  error instanceof NetworkError || (error instanceof ApiError && error.status === 429)

/**
 * Gửi lần lượt từng phần của file. Mỗi phần có mã chống trùng riêng, nên gửi lại hay bấm Tiếp tục
 * sau khi rớt mạng cũng không thêm hai lần.
 */
export class ImportRun {
  private readonly encoder = new TextEncoder()
  private readonly id = crypto.randomUUID()
  private stopped = false
  progress: ImportProgress = { sent: 0, created: 0, updated: 0, skipped: 0, issues: [] }

  constructor(
    private readonly input: { tableId: string; keyField?: string; rows: readonly ImportRow[] },
    private readonly onProgress: (progress: ImportProgress) => void,
    private readonly send: ImportSend = (body) => dataApi.importRecords(body),
    private readonly pause = 2_000,
  ) {}

  stop() {
    this.stopped = true
  }

  /** Chạy tới hết hoặc tới khi bị dừng. Lỗi thì ném ra, gọi lại là đi tiếp từ phần đang dở. */
  async run(): Promise<ImportProgress> {
    this.stopped = false
    const { tableId, keyField, rows } = this.input
    while (this.progress.sent < rows.length && !this.stopped) {
      const start = this.progress.sent
      const part = this.nextPart(start)
      const result = await this.sendPart({
        tableId,
        keyField,
        records: part.map(({ fields }) => fields),
        idempotencyKey: `import-${this.id}-${start}`,
      })
      const { created, updated, skipped, issues } = this.progress
      const more = result.issues.map(({ row, field, message }) => ({
        line: part[row]?.line ?? 0,
        field,
        message,
      }))
      this.progress = {
        sent: start + part.length,
        created: created + result.created,
        updated: updated + result.updated,
        skipped: skipped + result.skipped,
        issues: [...issues, ...more].slice(0, MAX_ISSUES),
      }
      this.onProgress(this.progress)
    }
    return this.progress
  }

  private nextPart(start: number): readonly ImportRow[] {
    const { rows } = this.input
    let bytes = 0
    let end = start
    while (end < rows.length && end - start < MAX_RECORDS_PER_CALL) {
      bytes += this.encoder.encode(JSON.stringify(rows[end]?.fields)).length + 1
      if (bytes > MAX_BYTES && end > start) break
      end += 1
    }
    return rows.slice(start, end)
  }

  private async sendPart(body: Parameters<ImportSend>[0]): Promise<RecordImported> {
    for (let tries = 1; ; tries += 1) {
      try {
        return await this.send(body)
      } catch (error) {
        if (!isPassing(error) || tries >= TRIES || this.stopped) throw error
        await wait(this.pause * tries)
      }
    }
  }
}
