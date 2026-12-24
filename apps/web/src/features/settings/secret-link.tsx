import { Button, TextField } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { copyText } from '../../lib/copy'

/** Link chỉ hiện một lần, máy chủ không giữ bản đọc được. */
export function SecretLink(props: {
  url: string
  hint: string
  /** Mặc định gọi là link. Khóa API thì đặt tên khác. */
  label?: string
  copyLabel?: string
  copied?: string
}) {
  const { t } = useLocale()
  const { url, hint } = props
  return (
    <div className="flex flex-col gap-4">
      <TextField
        label={props.label ?? t('link.label')}
        hint={hint}
        readOnly
        value={url}
        onChange={() => {}}
        onFocus={(event) => event.currentTarget.select()}
      />
      <Button icon="copy" onClick={() => void copyText(t, url, props.copied ?? t('link.copied'))}>
        {props.copyLabel ?? t('link.copy')}
      </Button>
    </div>
  )
}
