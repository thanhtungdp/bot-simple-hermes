import type { Db } from '@simple/db'
import type { Config } from './config'
import type { SecretBox } from './crypto'

export interface Services {
  config: Config
  db: Db
  secrets: SecretBox
}
