import { createOwnerAccount } from './operations/create-owner-account'

export { authenticateSession } from './authenticate'
export { type Auth, createAuth } from './better-auth'
export { authHeaders, registerAuthRoutes } from './routes'
export { createSetupLink } from './setup-link'
export const authOperations = [createOwnerAccount]
