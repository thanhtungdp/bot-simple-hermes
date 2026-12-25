import type { CallPhase } from '@simple/chat-core'
import { cx } from '@simple/ui-web'
import { type ReactNode, useEffect, useRef } from 'react'
import { useCalls } from './call-provider'

const BARS = 25
/** Nhịp ghi độ lớn vào dải sóng. */
const SAMPLE_MS = 45
/** Vòng ngoài đuổi theo tiếng nói chậm hơn vòng trong, nên cả cụm lan ra như gợn nước. */
const RINGS = [
  { chase: 0.35, reach: 0.22 },
  { chase: 0.18, reach: 0.45 },
  { chase: 0.09, reach: 0.75 },
]

/** Gọi mỗi khung hình. Vẽ thẳng vào thẻ để không dựng lại cả màn hình. */
function useFrames(draw: (now: number) => void) {
  const latest = useRef(draw)
  latest.current = draw
  useEffect(() => {
    let frame = 0
    const next = (now: number) => {
      latest.current(now)
      frame = requestAnimationFrame(next)
    }
    frame = requestAnimationFrame(next)
    return () => cancelAnimationFrame(frame)
  }, [])
}

/** Gợn sóng quanh mặt bot: lan đều khi chờ nghe, nở theo tiếng khi có người nói. */
export function Pulse({ phase, children }: { phase: CallPhase; children: ReactNode }) {
  const calls = useCalls()
  const rings = useRef<(HTMLSpanElement | null)[]>([])
  const shown = useRef(RINGS.map(() => 0))
  useFrames(() => {
    const level = phase === 'thinking' ? 0 : calls.level()
    RINGS.forEach(({ chase, reach }, i) => {
      const value = (shown.current[i] ?? 0) + (level - (shown.current[i] ?? 0)) * chase
      shown.current[i] = value
      const ring = rings.current[i]
      if (ring) ring.style.transform = `scale(${1 + value * reach})`
    })
  })
  return (
    <span className="relative grid size-38 place-items-center">
      {(phase === 'listening' || phase === 'speaking') &&
        [0, 1].map((wave) => (
          <span
            key={wave}
            className="absolute inset-2 animate-ripple rounded-full border-2 border-accent opacity-0"
            style={{ animationDelay: `${wave * 1.3}s` }}
          />
        ))}
      {RINGS.map(({ reach }, i) => (
        <span
          key={reach}
          ref={(ring) => {
            rings.current[i] = ring
          }}
          className="absolute inset-3 rounded-full bg-accent/10"
        />
      ))}
      <span className={cx('relative', phase === 'hearing' && 'animate-lean')}>{children}</span>
    </span>
  )
}

/** Dải sóng chạy từ giữa ra hai bên theo giọng nói, để người nói thấy ngay là micro có nghe. */
export function Waves({ active, muted }: { active: boolean; muted: boolean }) {
  const calls = useCalls()
  const bars = useRef<(HTMLSpanElement | null)[]>([])
  const history = useRef<number[]>([])
  const sampled = useRef(0)
  useFrames((now) => {
    if (now - sampled.current < SAMPLE_MS) return
    sampled.current = now
    const middle = (BARS - 1) / 2
    history.current = [calls.level(), ...history.current].slice(0, middle + 1)
    bars.current.forEach((bar, i) => {
      const far = Math.abs(i - middle)
      const breath = muted ? 0 : 0.06 * (1 + Math.sin(now / 420 - far * 0.55))
      const level = Math.sqrt(history.current[far] ?? 0) * (1 - (far / middle) * 0.55)
      if (bar) bar.style.transform = `scaleY(${Math.min(1, 0.1 + breath + level)})`
    })
  })
  return (
    <span
      aria-hidden="true"
      className={cx(
        'flex h-12 items-center gap-1 transition-colors duration-200',
        active ? 'text-accent' : 'text-muted',
      )}
    >
      {Array.from({ length: BARS }, (_, i) => (
        <span
          key={i}
          ref={(bar) => {
            bars.current[i] = bar
          }}
          className="h-full w-1 rounded-full bg-current transition-transform duration-75"
          style={{ transform: 'scaleY(0.1)' }}
        />
      ))}
    </span>
  )
}
