import { Button } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { copyText } from '../../lib/copy'
import { guideUrl, hermesPrompt } from './hermes-prompt'

/** Cho người chưa có Hermes: nhờ agent của họ cài, hoặc tự đọc hướng dẫn. */
export function HermesGuide() {
  const { t, locale } = useLocale()
  const prompt = hermesPrompt(locale, location.origin)
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl bg-row p-4">
      <p className="text-sm">{t('guide.lead')}</p>
      <Button
        variant="secondary"
        icon="copy"
        onClick={() => void copyText(t, prompt, t('guide.copied'))}
      >
        {t('guide.copy')}
      </Button>
      <a
        href={guideUrl(locale)}
        target="_blank"
        rel="noreferrer"
        className="text-sm font-semibold text-accent underline"
      >
        {t('guide.read')}
      </a>
    </div>
  )
}
