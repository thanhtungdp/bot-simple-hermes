export type Speak = (text: string) => Promise<{ audio: string }>

/** Giọng có sẵn trên máy người dùng. */
export function deviceVoice(language: string) {
  if (typeof speechSynthesis === 'undefined') return undefined
  return speechSynthesis.getVoices().find(({ lang }) => lang.slice(0, 2) === language)
}

function speakOnDevice(text: string, language: string) {
  return new Promise<void>((resolve) => {
    const words = new SpeechSynthesisUtterance(text)
    words.lang = language
    words.voice = deviceVoice(language) ?? null
    words.onend = () => resolve()
    words.onerror = () => resolve()
    speechSynthesis.speak(words)
  })
}

const toBytes = (base64: string) =>
  Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0)).buffer

/** Đọc từng câu theo thứ tự. Câu sau được chuẩn bị trong lúc câu trước đang đọc. */
export class Mouth {
  private turn = 0
  private waiting = 0
  private loading: Promise<unknown> = Promise.resolve()
  private playing: Promise<unknown> = Promise.resolve()
  private source: AudioBufferSourceNode | undefined

  constructor(
    private readonly audio: AudioContext,
    private readonly speak: Speak,
    private readonly host: {
      language: string
      /** Giọng của bot không đọc được tiếng của người dùng, nên dùng giọng trên máy họ. */
      useDevice: boolean
      onBusy: (busy: boolean) => void
      onError: (error: unknown) => void
    },
  ) {}

  get busy() {
    return this.waiting > 0
  }

  /** `onStart` chạy đúng lúc câu bắt đầu vang lên, để phụ đề khớp với tiếng. */
  say(text: string, onStart: () => void) {
    const { turn } = this
    if (this.waiting++ === 0) this.host.onBusy(true)
    const sound = this.loading.then(() => (turn === this.turn ? this.load(text) : null))
    this.loading = sound
    this.playing = this.playing.then(async () => {
      const buffer = await sound
      if (turn !== this.turn) return
      onStart()
      if (buffer) await this.play(buffer)
      else if (buffer === undefined) await speakOnDevice(text, this.host.language)
      if (turn === this.turn && --this.waiting === 0) this.host.onBusy(false)
    })
  }

  /** Tạm ngừng khi nghe có tiếng, vì chưa biết là người dùng chen ngang hay chỉ là tiếng ho. */
  pause() {
    this.audio.suspend().catch(() => {})
    globalThis.speechSynthesis?.pause()
  }

  resume() {
    // Gác máy giữa lúc bot đang nói thì đường tiếng đã đóng.
    this.audio.resume().catch(() => {})
    globalThis.speechSynthesis?.resume()
  }

  stop() {
    this.turn += 1
    this.source?.stop()
    globalThis.speechSynthesis?.cancel()
    this.resume()
    if (this.waiting === 0) return
    this.waiting = 0
    this.host.onBusy(false)
  }

  /** `undefined` nghĩa là để máy người dùng tự đọc. */
  private async load(text: string): Promise<AudioBuffer | undefined> {
    if (this.host.useDevice) return undefined
    try {
      const { audio } = await this.speak(text)
      return await this.audio.decodeAudioData(toBytes(audio))
    } catch (error) {
      if (!deviceVoice(this.host.language)) this.host.onError(error)
      return undefined
    }
  }

  private play(buffer: AudioBuffer) {
    return new Promise<void>((resolve) => {
      const source = this.audio.createBufferSource()
      source.buffer = buffer
      source.connect(this.audio.destination)
      source.onended = () => resolve()
      source.start()
      this.source = source
    })
  }
}
