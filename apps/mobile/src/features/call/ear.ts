import { SpeechGate, TICK_MS } from '@simple/chat-core'
import { requireNativeModule } from 'expo'
import type { AudioStream, AudioStreamOptions } from 'expo-audio'
import { toWav } from './wav'

/** Đủ rõ cho máy chép lời, mà câu dài vẫn nhẹ. */
const RATE = 16_000
/** Giữ lại đoạn ngay trước khi nhận ra tiếng nói, để không mất chữ đầu câu. */
const BEFORE_TICKS = 8
/** Máy chủ nhận mỗi lần khoảng 700 KB, nên câu quá dài được gửi thành từng phần. */
const PART_TICKS = 19_000 / TICK_MS

interface NativeAudio {
  AudioStream: new (options: Required<Omit<AudioStreamOptions, 'onBuffer'>>) => AudioStream
}

export interface EarEvents {
  onStart: () => void
  /** `more` là câu còn nói tiếp, phần sau sẽ tới ngay. */
  onSpeech: (wav: Uint8Array, more: boolean) => void
}

/** Nghe micro liên tục và cắt ra từng câu nói. Bot nói thì ngừng nghe, để không nghe nhầm loa. */
export class Ear {
  /** Độ lớn tiếng nói lúc này, từ 0 tới 1. */
  level = 0
  private readonly gate = new SpeechGate()
  private stream: AudioStream | undefined
  private frames: Int16Array[] = []
  private rest = new Int16Array(0)

  constructor(private readonly events: EarEvents) {}

  async open() {
    if (this.stream) return
    const { AudioStream: Stream } = requireNativeModule<NativeAudio>('ExpoAudio')
    const stream = new Stream({ sampleRate: RATE, channels: 1, encoding: 'int16' })
    this.stream = stream
    stream.addListener('audioStreamBuffer', ({ data, sampleRate }) => {
      if (this.stream === stream) this.hear(new Int16Array(data), sampleRate)
    })
    try {
      await stream.start()
      // Đã gác máy hoặc bot đã nói trong lúc micro đang mở.
      if (this.stream !== stream) stream.stop()
    } catch (error) {
      if (this.stream === stream) this.stream = undefined
      throw error
    }
  }

  close() {
    this.stream?.stop()
    this.stream = undefined
    this.drop()
  }

  private drop() {
    this.gate.reset()
    this.frames = []
    this.rest = new Int16Array(0)
    this.level = 0
  }

  private hear(samples: Int16Array, rate: number) {
    const size = Math.round((rate * TICK_MS) / 1000)
    const all = new Int16Array(this.rest.length + samples.length)
    all.set(this.rest)
    all.set(samples, this.rest.length)
    let at = 0
    for (; at + size <= all.length; at += size) this.tick(all.slice(at, at + size), rate)
    this.rest = all.slice(at)
  }

  private tick(frame: Int16Array, rate: number) {
    let power = 0
    for (const sample of frame) power += sample * sample
    const level = Math.sqrt(power / frame.length) / 32_768
    this.level = Math.min(1, level * 8)
    this.frames.push(frame)
    const change = this.gate.push(level, false)
    if (change === 'start') this.events.onStart()
    if (change === 'end') return this.give(rate, false)
    if (!this.gate.talking) this.frames = this.frames.slice(-BEFORE_TICKS)
    else if (this.frames.length >= PART_TICKS) this.give(rate, true)
  }

  private give(rate: number, more: boolean) {
    const { frames } = this
    this.frames = []
    this.events.onSpeech(toWav(frames, rate), more)
  }
}
