import { type AgentEndpoint, AgentError, LOCAL_CREDENTIAL } from '@simple/agent-core'

/** Mã đóng WebSocket mà cổng nội bộ của Simple dùng khi máy đang tắt. */
const MACHINE_OFF = 4503

export const isLocal = ({ credential }: AgentEndpoint) => credential === LOCAL_CREDENTIAL

export const machineOff = () => new AgentError('offline', 'Máy chạy bot đang tắt')

export const isMachineOff = (from: Response | number) =>
  typeof from === 'number' ? from === MACHINE_OFF : from.headers.get('x-simple-machine') === 'off'

const PROFILE_ACTION = /^\/api\/profiles\/([\w-]+)(\/.*)?$/

/**
 * Hermes cấp vé cho từng lời gọi, và mỗi vé chỉ dùng được cho một loại việc của một profile. Ở đây
 * ghi cần vé nào, Connector xin vé đó ngay trên máy. Luật lấy từ Hermes Desktop.
 */
export function grantFor(path: string, method: string, body?: object): string {
  const { pathname, searchParams } = new URL(path, 'http://x')
  if (method === 'POST' && pathname === '/api/profiles') return 'native-profile-create'
  const [, named, rest] = PROFILE_ACTION.exec(pathname) ?? []
  if (named && !rest && (method === 'PATCH' || method === 'DELETE')) {
    return `native-profile-registry ${named}`
  }
  const inBody = body && 'profile' in body && typeof body.profile === 'string' ? body.profile : ''
  const profile = searchParams.get('profile') || inBody || named
  return profile ? `native-http ${profile}` : 'native-http'
}
