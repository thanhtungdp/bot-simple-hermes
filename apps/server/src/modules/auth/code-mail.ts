import type { Translate } from '@simple/i18n'

export const CODE_MINUTES = 10

/** Mã nằm trong tiêu đề để đọc được ngay từ thông báo của điện thoại. */
export const codeMail = (t: Translate, code: string) => ({
  subject: t('mail.codeSubject', { code }),
  body: [t('mail.codeBody', { minutes: CODE_MINUTES }), t('mail.codeIgnore')],
  code,
})
