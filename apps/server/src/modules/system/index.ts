import { checkVersion } from './operations/check-version'
import { getSystem } from './operations/get-system'
import { listBackups } from './operations/list-backups'
import { saveSystemSettings } from './operations/save-system-settings'
import { startBackup } from './operations/start-backup'
import { startRestore } from './operations/start-restore'
import { startUpdate } from './operations/start-update'

export { createBackup } from './backup/backups'
export { createMaintenance } from './maintenance'
export { registerMaintenanceGate } from './maintenance-gate'
export { beat } from './state-files'
export { restoreAndWait } from './tasks'
export const systemOperations = [
  getSystem,
  saveSystemSettings,
  checkVersion,
  startUpdate,
  listBackups,
  startBackup,
  startRestore,
]
