/** Mỗi nhịp đo cách nhau từng này mili giây. */
export const TICK_MS = 50
const QUIETEST = 0.012
const START_TICKS = 3
/** Lúc bot đang nói, phải nói rõ và lâu hơn mới tính là chen ngang, để loa không tự ngắt lời bot. */
const BARGE_TICKS = 6
const BARGE_FACTOR = 2
/** Ngừng khoảng này thì coi như đã nói xong câu. */
const END_TICKS = 18
const LONGEST_TICKS = 60_000 / TICK_MS

/** Nghe mức âm thanh để biết khi nào người dùng bắt đầu nói và nói xong. Tự quen với tiếng ồn nền. */
export class SpeechGate {
  talking = false
  private floor = QUIETEST / 3
  private loud = 0
  private quiet = 0
  private length = 0

  push(level: number, botTalking: boolean): 'start' | 'end' | null {
    const threshold = Math.max(QUIETEST, this.floor * 3) * (botTalking ? BARGE_FACTOR : 1)
    const heard = level > (this.talking ? threshold * 0.6 : threshold)
    if (!this.talking) {
      // Tiếng ồn giảm thì theo ngay, tăng thì theo từ từ để không nhầm tiếng nói là tiếng ồn.
      this.floor += (level - this.floor) * (level < this.floor ? 0.3 : 0.01)
      this.loud = heard ? this.loud + 1 : 0
      if (this.loud < (botTalking ? BARGE_TICKS : START_TICKS)) return null
      this.talking = true
      this.quiet = 0
      this.length = 0
      return 'start'
    }
    this.length += 1
    this.quiet = heard ? 0 : this.quiet + 1
    if (this.quiet < END_TICKS && this.length < LONGEST_TICKS) return null
    this.reset()
    return 'end'
  }

  reset() {
    this.talking = false
    this.loud = 0
  }
}
