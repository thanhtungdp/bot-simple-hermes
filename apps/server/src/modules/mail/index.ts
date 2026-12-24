import { getMailSettings } from './operations/get-mail-settings'
import { saveMailSettings } from './operations/save-mail-settings'
import { turnOffMail } from './operations/turn-off-mail'

export { canSendMail, sendMail } from './mailer'
export const mailOperations = [getMailSettings, saveMailSettings, turnOffMail]
