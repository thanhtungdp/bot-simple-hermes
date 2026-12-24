const DURATION_MS = 200
const FRICTION = 0.94
const MIN_SPEED = 0.3
/** Dừng tay lâu hơn mức này rồi mới thả thì không trôi tiếp. */
const PAUSE_MS = 60

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Đi mượt từ 0 tới 1. Trả về hàm dừng giữa chừng. */
export function glide(step: (progress: number) => void): () => void {
  if (reduced()) {
    step(1)
    return () => {}
  }
  const start = performance.now()
  let frame = requestAnimationFrame(function next(now) {
    const part = Math.min(1, Math.max(0, now - start) / DURATION_MS)
    step(1 - (1 - part) ** 3)
    if (part < 1) frame = requestAnimationFrame(next)
  })
  return () => cancelAnimationFrame(frame)
}

/** Đo tốc độ kéo, để khi thả tay thì trôi thêm một chút rồi dừng. */
export function createThrow(move: (dx: number, dy: number) => void) {
  let speed = { x: 0, y: 0 }
  let last = 0
  let frame = 0
  const stop = () => cancelAnimationFrame(frame)
  return {
    stop,
    begin() {
      stop()
      speed = { x: 0, y: 0 }
    },
    drag(dx: number, dy: number) {
      speed = { x: speed.x * 0.6 + dx * 0.4, y: speed.y * 0.6 + dy * 0.4 }
      last = performance.now()
      move(dx, dy)
    },
    release() {
      if (reduced() || performance.now() - last > PAUSE_MS) return
      frame = requestAnimationFrame(function next() {
        speed = { x: speed.x * FRICTION, y: speed.y * FRICTION }
        if (Math.hypot(speed.x, speed.y) < MIN_SPEED) return
        move(speed.x, speed.y)
        frame = requestAnimationFrame(next)
      })
    },
  }
}
