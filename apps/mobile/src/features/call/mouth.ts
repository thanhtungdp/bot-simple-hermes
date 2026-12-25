import { type AudioPlayer, createAudioPlayer } from 'expo-audio'
import { File, Paths } from 'expo-file-system'

/** Quá lâu mà không báo đọc xong thì sang câu sau, để cuộc gọi không đứng im. */
const LONGEST_MS = 90_000
/** iPhone dựa vào đuôi file để biết loại âm thanh. */
const ENDINGS: Record<string, string> = {
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
}

/** Đọc từng câu theo thứ tự. Câu sau được tải trong lúc câu trước đang đọc. */
export class Mouth {
  private turn = 0
  private waiting = 0
  private loading: Promise<unknown> = Promise.resolve()
  private playing: Promise<unknown> = Promise.resolve()
  private hush: (() => void) | undefined

  constructor(
    private readonly speak: (text: string) => Promise<{ mime: string; audio: string }>,
    private readonly host: {
      onBusy: (busy: boolean) => void | Promise<void>
      onError: (error: unknown) => void
    },
  ) {}

  get busy() {
    return this.waiting > 0
  }

  /** `onStart` chạy đúng lúc câu bắt đầu vang lên, để phụ đề khớp với tiếng. */
  say(text: string, onStart: () => void) {
    const { turn } = this
    const first = this.waiting++ === 0
    const ready = first ? this.host.onBusy(true) : undefined
    const sound = this.loading.then(() => (turn === this.turn ? this.load(text) : undefined))
    this.loading = sound
    this.playing = this.playing.then(async () => {
      await ready
      const file = await sound
      if (turn === this.turn) {
        onStart()
        if (file) await this.play(file)
      }
      if (file?.exists) file.delete()
      if (turn === this.turn && --this.waiting === 0) await this.host.onBusy(false)
    })
  }

  stop() {
    this.turn += 1
    this.hush?.()
    if (this.waiting === 0) return
    this.waiting = 0
    void this.host.onBusy(false)
  }

  private async load(text: string): Promise<File | undefined> {
    try {
      const { mime, audio } = await this.speak(text)
      const file = new File(Paths.cache, `call-${crypto.randomUUID()}.${ENDINGS[mime] ?? 'mp3'}`)
      file.write(audio, { encoding: 'base64' })
      return file
    } catch (error) {
      this.host.onError(error)
      return undefined
    }
  }

  private play(file: File) {
    return new Promise<void>((resolve) => {
      const player: AudioPlayer = createAudioPlayer({ uri: file.uri }, { updateInterval: 100 })
      const done = () => {
        clearTimeout(timer)
        this.hush = undefined
        player.remove()
        resolve()
      }
      const timer = setTimeout(done, LONGEST_MS)
      this.hush = done
      player.addListener('playbackStatusUpdate', ({ didJustFinish }) => {
        if (didJustFinish) done()
      })
      player.play()
    })
  }
}
