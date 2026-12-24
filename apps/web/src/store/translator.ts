import type { Me, Message } from '@simple/contracts'
import type { Api } from '../lib/api'
import type { ChatStore } from './chat-store'

type Language = Me['locale']
const KEY = 'simple-translate'

const VIETNAMESE = /[ăâđêôơưàảãạáằẳẵặắầẩẫậấèẻẽẹéềểễệếìỉĩịíòỏõọóồổỗộốờởỡợớùủũụúừửữựứỳỷỹỵý]/i

const readRooms = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

/** Dịch tin nhắn. Bản dịch chỉ nằm trên máy người xem và mất khi tải lại trang. */
export class Translator {
  private last: Promise<unknown> = Promise.resolve()

  constructor(
    private readonly api: Api,
    private readonly store: ChatStore,
  ) {
    store.setState({ autoTranslate: readRooms() })
  }

  setAuto(conversationId: string, on: boolean) {
    const others = this.store.getState().autoTranslate.filter((id) => id !== conversationId)
    const autoTranslate = on ? [...others, conversationId] : others
    this.store.setState({ autoTranslate })
    localStorage.setItem(KEY, JSON.stringify(autoTranslate))
  }

  /** Chỉ dịch tự động tin chưa phải tiếng của người xem, để không gọi mô hình vô ích. */
  needs({ text, erased }: Message, to: Language) {
    return !erased && /\p{L}{2}/u.test(text) && !(to === 'vi' && VIETNAMESE.test(text))
  }

  /** Lần lượt từng tin để không chiếm hết máy chủ bot. */
  translate({ id }: Message, to: Language): Promise<void> {
    const key = `${id}:${to}`
    if (this.store.getState().translations[key] !== undefined) return Promise.resolve()
    this.set(key, null)
    const task = this.last.then(async () => {
      try {
        this.set(key, (await this.api.translate(id, to)).text)
      } catch (error) {
        this.hide(id, to)
        throw error
      }
    })
    this.last = task.catch(() => {})
    return task
  }

  hide(id: string, to: Language) {
    this.store.setState(({ translations: { [`${id}:${to}`]: _, ...translations } }) => ({
      translations,
    }))
  }

  private set(key: string, text: string | null) {
    this.store.setState(({ translations }) => ({ translations: { ...translations, [key]: text } }))
  }
}
