import { me } from './operations/me'
import { setLocale } from './operations/set-locale'

export { createOwner, findActiveUser } from './users.repo'
export const userOperations = [me, setLocale]
