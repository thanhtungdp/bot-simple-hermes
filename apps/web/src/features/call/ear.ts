import { SpeechGate, TICK_MS } from '@simple/chat-core'
import { AUDIO_TYPES } from '../voice/audio-types'

/** Bản ghi phải bắt đầu trước khi người dùng nói, nên lúc im lặng cứ thu rồi bỏ sau từng này nhịp. */
const RESTART_TICKS = 80

export interface EarEvents {
  onStart: () => void
  onSpeech: (audio: Blob) => void
}

/** Mở micro có lọc tiếng vọng và tiếng ồn. Ném lỗi khi không được phép. */
export const openMic = () =>
  navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  })

/** Nghe micro liên tục và cắt ra từng câu nói. */
export class Ear {
  /** Độ lớn tiếng nói lúc này, từ 0 tới 1. */
  level = 0
  botTalking = false
  private readonly gate = new SpeechGate()
  private readonly meter: AnalyserNode
  private readonly samples: Float32Array<ArrayBuffer>
  private readonly timer: ReturnType<typeof setInterval>
  private recorder: MediaRecorder
  private idle = 0

  constructor(
    private readonly mic: MediaStream,
    audio: AudioContext,
    private readonly events: EarEvents,
  ) {
    this.meter = audio.createAnalyser()
    this.meter.fftSize = 1024
    this.samples = new Float32Array(this.meter.fftSize)
    audio.createMediaStreamSource(mic).connect(this.meter)
    this.recorder = this.record()
    this.timer = setInterval(() => this.tick(), TICK_MS)
  }

  close() {
    clearInterval(this.timer)
    this.recorder.ondataavailable = null
    if (this.recorder.state !== 'inactive') this.recorder.stop()
  }

  /** Bỏ câu đang nói dở, dùng khi tắt micro. */
  drop() {
    this.gate.reset()
    this.restart()
  }

  private record() {
    const [mimeType] = AUDIO_TYPES.find(([type]) => MediaRecorder.isTypeSupported(type)) ?? []
    const recorder = new MediaRecorder(this.mic, { mimeType, audioBitsPerSecond: 32_000 })
    recorder.start()
    this.idle = 0
    return recorder
  }

  private restart(use?: (audio: Blob) => void) {
    const { recorder } = this
    recorder.ondataavailable = use
      ? ({ data }) => use(new Blob([data], { type: recorder.mimeType.split(';')[0] ?? '' }))
      : null
    recorder.stop()
    this.recorder = this.record()
  }

  private tick() {
    this.meter.getFloatTimeDomainData(this.samples)
    const level = Math.sqrt(this.samples.reduce((sum, x) => sum + x * x, 0) / this.samples.length)
    this.level = Math.min(1, level * 8)
    const change = this.gate.push(level, this.botTalking)
    if (change === 'start') this.events.onStart()
    if (change === 'end') this.restart(this.events.onSpeech)
    if (!this.gate.talking && ++this.idle > RESTART_TICKS) this.restart()
  }
}
