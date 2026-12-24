import type { Organization } from '@simple/contracts'
import type { Db, Tx } from '@simple/db'
import type { Config } from '../../platform/config'
import { readSetting } from '../../platform/settings'
import { enabledProviders } from '../auth'
import { canSendMail } from '../mail'

export const publicInfo = async (db: Db | Tx, config: Config): Promise<Organization> => ({
  ...(await readSetting(db, 'organization')),
  mail: await canSendMail(db),
  providers: enabledProviders(config),
})
