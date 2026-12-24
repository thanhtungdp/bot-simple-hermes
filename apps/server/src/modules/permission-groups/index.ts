import { accountAccess } from './operations/account-access'
import { createGroup } from './operations/create-group'
import { deleteGroup } from './operations/delete-group'
import { listGroups } from './operations/list-groups'
import { setAccountAgent } from './operations/set-account-agent'
import { setAccountGroups } from './operations/set-account-groups'
import { setGroupMembers } from './operations/set-group-members'
import { updateGroup } from './operations/update-group'

export const permissionGroupOperations = [
  listGroups,
  createGroup,
  updateGroup,
  deleteGroup,
  setAccountGroups,
  setAccountAgent,
  setGroupMembers,
  accountAccess,
]
