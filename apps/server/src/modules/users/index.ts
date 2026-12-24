import { me } from './operations/me'
import { setLocale } from './operations/set-locale'
import { setTheme } from './operations/set-theme'

export { createOwner, findActiveUser } from './users.repo'
export const userOperations = [me, setLocale, setTheme]
