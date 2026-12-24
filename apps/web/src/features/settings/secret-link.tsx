import { Button, TextField } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { copyText } from '../../lib/copy'

/** Link chỉ hiện một lần, máy chủ không giữ bản đọc được. */
export function SecretLink({ url, hint }: { url: string; hint: string }) {
  const { t } = useLocale()
  return (
    <div className="flex flex-col gap-4">
      <TextField
        label={t('link.label')}
        hint={hint}
        readOnly
        value={url}
        onChange={() => {}}
        onFocus={(event) => event.currentTarget.select()}
      />
      <Button icon="copy" onClick={() => void copyText(t, url, t('link.copied'))}>
        {t('link.copy')}
      </Button>
    </div>
  )
}
