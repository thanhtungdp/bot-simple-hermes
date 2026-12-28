import { type ChildProcess, spawn } from 'node:child_process'
import { z } from 'zod'
import { agentEnv, run } from './run'

const START_TIMEOUT_S = 90
const MINT_TIMEOUT_MS = 15_000

const Attached = z.looseObject({
  endpoint: z.looseObject({ api_origin: z.url() }).nullable(),
  message: z.string().optional(),
})
const Reply = z.looseObject({
  id: z.union([z.number(), z.string()]).nullish(),
  ok: z.boolean().optional(),
  ticket: z.string().optional(),
  error: z.looseObject({ code: z.string().default('') }).optional(),
})

interface Waiting {
  resolve: (ticket: string) => void
  reject: (error: Error) => void
  timer: NodeJS.Timeout
}

/** Dòng JSON cuối cùng, vì Hermes có thể in cảnh báo trước nó. */
export function lastJson(text: string): unknown {
  for (const line of text.trim().split('\n').reverse()) {
    try {
      return JSON.parse(line)
    } catch {}
  }
  return undefined
}

/**
 * Một phiên xin vé của Hermes. Đây là đường Hermes làm cho ứng dụng ở máy khác: ai chạy được lệnh
 * bằng đúng tài khoản trên máy này thì xin được vé, nên không cần đặt mật khẩu nào.
 */
export class HermesTickets {
  private waiting = new Map<string, Waiting>()
  private nextId = 0
  private rest = ''
  closed = false

  private constructor(
    readonly origin: string,
    private readonly child: ChildProcess,
  ) {
    child.stdout?.setEncoding('utf8').on('data', (text: string) => this.read(text))
    child.stdin?.on('error', () => {})
    child.on('error', () => this.close())
    child.on('exit', () => this.close())
  }

  /** Bật gateway của Hermes nếu nó chưa chạy. */
  static async open(program: string): Promise<HermesTickets> {
    const args = ['gateway', 'attach', '--start', '--timeout', String(START_TIMEOUT_S)]
    const { stdout } = await run(program, args, (START_TIMEOUT_S + 15) * 1000)
    const attached = Attached.safeParse(lastJson(stdout))
    const origin = attached.data?.endpoint?.api_origin
    if (!origin) throw new Error(attached.data?.message ?? 'Hermes chưa chạy được')
    const child = spawn(program, ['gateway', 'tickets', '--serve'], {
      env: agentEnv(),
      stdio: ['pipe', 'pipe', 'ignore'],
    })
    return new HermesTickets(origin, child)
  }

  mint(purpose: string, profile: string | null): Promise<string> {
    if (this.closed) return Promise.reject(new Error('Hermes vừa tắt'))
    const id = `v${++this.nextId}`
    return new Promise((resolve, reject) => {
      // Không trả lời là phiên này hỏng, bỏ đi để lần sau mở phiên mới.
      const timer = setTimeout(() => this.close(), MINT_TIMEOUT_MS)
      this.waiting.set(id, { resolve, reject, timer })
      this.child.stdin?.write(`${JSON.stringify({ id, purpose, ...(profile && { profile }) })}\n`)
    })
  }

  private read(text: string) {
    const lines = (this.rest + text).split('\n')
    this.rest = lines.pop() ?? ''
    for (const line of lines) {
      const reply = Reply.safeParse(lastJson(line)).data
      const waiting = this.waiting.get(String(reply?.id))
      if (!reply || !waiting) continue
      this.waiting.delete(String(reply.id))
      clearTimeout(waiting.timer)
      if (reply.ticket) waiting.resolve(reply.ticket)
      else waiting.reject(new Error(`Hermes không cấp vé: ${reply.error?.code ?? 'không rõ'}`))
    }
  }

  close() {
    if (this.closed) return
    this.closed = true
    for (const { reject, timer } of this.waiting.values()) {
      clearTimeout(timer)
      reject(new Error('Hermes vừa tắt'))
    }
    this.waiting.clear()
    this.child.kill()
  }
}
