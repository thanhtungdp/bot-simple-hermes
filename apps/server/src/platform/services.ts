import type { Db } from '@simple/db'
import type { Config } from './config'
import type { SecretBox } from './crypto'
import type { Storage } from './storage'

export interface Services {
  config: Config
  db: Db
  secrets: SecretBox
  storage: Storage
}
