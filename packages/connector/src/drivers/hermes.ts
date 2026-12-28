import type { FoundAgent, Open } from '../line'
import type { AgentDriver, Target } from './driver'
import { HermesTickets } from './hermes-tickets'
import { findProgram, run } from './run'

/** Máy chủ Simple ghi cần loại vé nào và cho bot nào, theo đúng luật của Hermes. */
const GRANT = 'x-simple-grant'
const TICKET = 'x-hermes-gateway-ticket'
const PROTOCOL = 'hermes-gateway-v1'
const HOST_SOCKET = '/api/ws'
const PROBE_TIMEOUT_MS = 30_000
/** Hermes từ chối vì yêu cầu sai thì xin lại cũng vô ích. */
const FINAL = /unknown_profile|profile_not_served|unsupported_purpose|invalid_request/

/** Nối tới gateway của Hermes đang có trên máy. Hermes vẫn chỉ nghe ở địa chỉ nội bộ. */
export class HermesDriver implements AgentDriver {
  readonly kind = 'hermes'
  private tickets: Promise<HermesTickets> | undefined
  private opening: Promise<HermesTickets> | undefined

  constructor(private readonly locate = () => findProgram('hermes')) {}

  async find(): Promise<FoundAgent | undefined> {
    const program = this.locate()
    if (!program) return undefined
    const [version, probe] = await Promise.all([
      run(program, ['--version'], PROBE_TIMEOUT_MS),
      run(program, ['gateway', 'tickets', '--probe'], PROBE_TIMEOUT_MS),
    ])
    const known = /v?(\d+\.\d+\.\d+\S*)/.exec(version.stdout)?.[1] ?? null
    const problem = version.code !== 0 ? 'broken' : probe.code !== 0 ? 'outdated' : null
    return { kind: this.kind, version: known, problem }
  }

  async route(open: Open): Promise<Target> {
    const headers = { ...open.headers }
    const grant = headers[GRANT]
    delete headers[GRANT]
    if (open.kind === 'ws') {
      const url = new URL(open.path, 'http://x')
      if (url.pathname !== HOST_SOCKET) {
        return { origin: (await this.session()).origin, path: open.path, headers }
      }
      const { origin, ticket } = await this.mint('interactive', null)
      url.searchParams.delete('ticket')
      return {
        origin,
        path: url.pathname + url.search,
        headers,
        protocols: [PROTOCOL, `hermes-gateway-ticket.${ticket}`],
      }
    }
    if (typeof grant !== 'string') throw new Error('Thiếu loại vé')
    const [purpose = '', profile] = grant.split(' ')
    const { origin, ticket } = await this.mint(purpose, profile || null)
    return { origin, path: open.path, headers: { ...headers, [TICKET]: ticket } }
  }

  /** Hermes vừa khởi động lại thì phiên xin vé cũ hỏng, nên thử lại đúng một lần với phiên mới. */
  private async mint(purpose: string, profile: string | null) {
    for (let again = false; ; again = true) {
      const tickets = await this.session()
      try {
        return { origin: tickets.origin, ticket: await tickets.mint(purpose, profile) }
      } catch (error) {
        if (again || (error instanceof Error && FINAL.test(error.message))) throw error
        tickets.close()
      }
    }
  }

  /** Nhiều lời gọi cùng lúc dùng chung một phiên. */
  private async session(): Promise<HermesTickets> {
    const current = await this.tickets?.catch(() => undefined)
    if (current && !current.closed) return current
    const program = this.locate()
    if (!program) throw new Error('Máy này chưa cài Hermes')
    this.opening ??= HermesTickets.open(program).finally(() => {
      this.opening = undefined
    })
    this.tickets = this.opening
    return this.opening
  }

  stop() {
    void this.tickets?.then(
      (tickets) => tickets.close(),
      () => {},
    )
  }
}
