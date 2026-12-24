import { invite } from './operations/invite'
import { listAccounts } from './operations/list-accounts'
import { listPeople } from './operations/list-people'
import { me } from './operations/me'
import { revokeInvite } from './operations/revoke-invite'
import { setDisabled } from './operations/set-disabled'
import { setLocale } from './operations/set-locale'
import { setReading } from './operations/set-reading'
import { setRole } from './operations/set-role'
import { setTheme } from './operations/set-theme'
import { setWallpaper } from './operations/set-wallpaper'
import { signOutEverywhere } from './operations/sign-out-everywhere'
import { updateProfile } from './operations/update-profile'

export { getAccount } from './accounts.repo'
export { registerAvatars } from './avatars'
export { takeInvite } from './invites.repo'
export { findManaged } from './manage'
export { createUser, endSessions, findActiveUser, findPeople, findUserByEmail } from './users.repo'
export const userOperations = [
  me,
  updateProfile,
  setLocale,
  setTheme,
  setWallpaper,
  setReading,
  listPeople,
  listAccounts,
  invite,
  revokeInvite,
  setRole,
  setDisabled,
  signOutEverywhere,
]
