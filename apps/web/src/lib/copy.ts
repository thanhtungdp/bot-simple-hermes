import type { Translate } from '@simple/i18n'
import { toast } from '@simple/ui-web'

export async function copyText(t: Translate, text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast(done)
  } catch {
    toast(t('link.copyByHand'))
  }
}
