import type { Conversation, Me } from '@simple/contracts'

/** Người tạo kênh, hoặc người quản lý tài khoản. */
export const canManageChannel = (me: Me, { createdBy }: Pick<Conversation, 'createdBy'>) =>
  createdBy === me.id || me.permissions.includes('users.manage')
