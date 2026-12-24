import { createInboundHook } from './operations/create-inbound-hook'
import { listInboundHooks } from './operations/list-inbound-hooks'
import { receiveInboundHook } from './operations/receive-inbound-hook'
import { revokeInboundHook } from './operations/revoke-inbound-hook'

export { registerInboundHooks } from './route'
export const inboundHookOperations = [
  createInboundHook,
  listInboundHooks,
  revokeInboundHook,
  receiveInboundHook,
]
