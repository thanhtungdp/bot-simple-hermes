import { IconButton } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { copyText } from '../../lib/copy'

/** Một lệnh dài để chép sang máy chủ, không tự xuống dòng giữa chừng khi dán. */
export function CommandLine({ children }: { children: string }) {
  const { t } = useLocale()
  return (
    <div className="flex w-full items-center gap-1 rounded-xl bg-secondary py-1 pr-1 pl-3 text-left">
      <code className="max-h-28 min-w-0 flex-1 overflow-y-auto py-1.5 text-[13px] wrap-anywhere select-all">
        {children}
      </code>
      <IconButton
        icon="copy"
        label={t('setup.copy')}
        onClick={() => void copyText(t, children, t('setup.copied'))}
      />
    </div>
  )
}
