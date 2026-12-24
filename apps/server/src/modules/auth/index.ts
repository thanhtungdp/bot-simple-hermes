import { createOwnerAccount } from './operations/create-owner-account'
import { createPasswordLink } from './operations/create-password-link'
import { join } from './operations/join'
import { listSignIns } from './operations/list-sign-ins'
import { requestReset } from './operations/request-reset'
import { resetPassword } from './operations/reset-password'

export { authenticateSession } from './authenticate'
export { type Auth, createAuth } from './better-auth'
export { createSetupLink } from './one-time-links'
export { authHeaders, registerAuthRoutes } from './routes'
export const authOperations = [
  createOwnerAccount,
  join,
  createPasswordLink,
  requestReset,
  resetPassword,
  listSignIns,
]
