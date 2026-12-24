import { Button, TextField, toast } from '@simple/ui-web'
import { useLocale } from '../../app/locale'

/** Link chỉ hiện một lần, máy chủ không giữ bản đọc được. */
export function SecretLink({ url, hint }: { url: string; hint: string }) {
  const { t } = useLocale()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      toast(t('link.copied'))
    } catch {
      toast(t('link.copyByHand'))
    }
  }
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
      <Button icon="copy" onClick={copy}>
        {t('link.copy')}
      </Button>
    </div>
  )
}
