import type { Quote } from '@simple/contracts'
import type { ChatStore, LocalFile } from './chat-store'

/** Những gì đang soạn dở ở từng ô nhập, tìm theo `placeKey`. */
export class Drafts {
  constructor(private readonly store: ChatStore) {}

  setText(key: string, text: string) {
    this.store.setState(({ drafts }) => ({ drafts: { ...drafts, [key]: text } }))
  }

  setFiles(key: string, files: LocalFile[]) {
    this.store.setState(({ draftFiles }) => ({ draftFiles: { ...draftFiles, [key]: files } }))
  }

  setQuote(key: string, quote: Quote | null) {
    this.store.setState(({ quotes }) => ({ quotes: { ...quotes, [key]: quote } }))
  }
}
