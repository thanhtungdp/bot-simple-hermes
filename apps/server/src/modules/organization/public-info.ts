import type { Organization } from '@simple/contracts'
import type { Db, Tx } from '@simple/db'
import { readSetting } from '../../platform/settings'
import { canSendMail } from '../mail'

export const publicInfo = async (db: Db | Tx): Promise<Organization> => ({
  ...(await readSetting(db, 'organization')),
  mail: await canSendMail(db),
})
