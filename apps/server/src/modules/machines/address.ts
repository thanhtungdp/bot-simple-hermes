import type { MachineAgentKind } from '@simple/contracts'
import { safeEqual } from '../../platform/crypto'
import type { Services } from '../../platform/services'

const PURPOSE = 'machine-line'

/**
 * Địa chỉ nội bộ dẫn tới một agent trên một máy. Adapter dùng nó như địa chỉ máy chủ bình thường,
 * không cần biết ở giữa có đường dây. Chữ ký để dịch vụ khác trong cùng mạng Docker không gọi được.
 */
export function lineAddress(
  { config, secrets }: Pick<Services, 'config' | 'secrets'>,
  machineId: string,
  kind: MachineAgentKind,
) {
  const place = `${machineId}/${kind}`
  return `${config.LINE_URL}/${secrets.sign(PURPOSE, place)}/${place}`
}

export function readAddress({ secrets }: Pick<Services, 'secrets'>, url: string) {
  const [, signature = '', machineId = '', kind = ''] = url.split(/[/?]/)
  const place = `${machineId}/${kind}`
  if (!safeEqual(signature, secrets.sign(PURPOSE, place))) return undefined
  const path = url.slice(signature.length + place.length + 2)
  return { machineId, kind, path: path.startsWith('/') ? path : `/${path}` }
}
