import type { Api } from './api'
import type { ChatStore, LocalFile } from './chat-store'
import type { LocalDb } from './local-db'
import type { FileSource } from './transport'

/** Nội dung các file chờ gửi: giữ trong bộ nhớ và trên máy để không mất khi đóng app. */
export class OutgoingFiles {
  private readonly blobs = new Map<string, FileSource>()

  constructor(
    private readonly api: Api,
    private readonly db: LocalDb,
    private readonly store: ChatStore,
  ) {}

  add(
    blob: FileSource,
    info: Pick<LocalFile, 'name' | 'width' | 'height' | 'duration'>,
  ): LocalFile {
    const key = crypto.randomUUID()
    this.blobs.set(key, blob)
    return { ...info, key, mime: blob.type, size: blob.size, uploadedId: null }
  }

  async read(key: string): Promise<FileSource | undefined> {
    return this.blobs.get(key) ?? (await this.db.blob(key))
  }

  /** Máy hết chỗ chứa thì vẫn gửi được, chỉ là không còn file nếu đóng app trước khi gửi xong. */
  async keep(files: LocalFile[]) {
    await Promise.allSettled(
      files.map(async ({ key }) => {
        const blob = this.blobs.get(key)
        if (blob) await this.db.saveBlob(key, blob)
      }),
    )
  }

  drop(files: LocalFile[]) {
    for (const { key } of files) {
      this.blobs.delete(key)
      void this.db.deleteBlob(key)
      this.setProgress(key, undefined)
    }
  }

  async upload(conversationId: string, file: LocalFile): Promise<LocalFile> {
    if (file.uploadedId) return file
    const blob = await this.read(file.key)
    // Không còn nội dung thì bỏ qua file này, chữ trong tin vẫn được gửi.
    if (!blob) return file
    const report = (part: number) => this.setProgress(file.key, part)
    const { id } = await this.api.uploadFile(conversationId, file, blob, report)
    return { ...file, uploadedId: id }
  }

  private setProgress(key: string, part: number | undefined) {
    this.store.setState(({ uploads: { [key]: _, ...uploads } }) => ({
      uploads: part === undefined ? uploads : { ...uploads, [key]: part },
    }))
  }
}
