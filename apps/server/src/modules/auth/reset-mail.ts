import type { Translate } from '@simple/i18n'

export const resetMail = (t: Translate, url: string) => ({
  subject: t('mail.resetSubject'),
  body: [t('mail.resetBody'), t('mail.resetIgnore')],
  action: { label: t('mail.resetAction'), url },
})
