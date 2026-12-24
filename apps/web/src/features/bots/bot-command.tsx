import { Icon } from '@simple/ui-web'
import { useLocale } from '../../app/locale'

const COMMAND = '/bot'

/** `/bot ba bot kế toán, kho và sale` trả về phần yêu cầu. Không phải lệnh thì trả về `null`. */
export function botRequest(text: string): string | null {
  const [word, ...rest] = text.trim().split(/\s+/)
  return word?.toLowerCase() === COMMAND ? rest.join(' ') : null
}

/** Gõ dấu / thì gợi ý lệnh tạo bot. */
export function BotCommandHint({ text, onPick }: { text: string; onPick: () => void }) {
  const { t } = useLocale()
  if (!text.startsWith('/') || !COMMAND.startsWith(text.toLowerCase())) return null
  return (
    <button
      type="button"
      // Giữ con trỏ ở ô nhập, để bàn phím điện thoại không bị đóng lại.
      onPointerDown={(event) => event.preventDefault()}
      onClick={onPick}
      className="absolute inset-x-0 bottom-full z-10 mb-2 flex min-h-13 animate-pop items-center gap-3 rounded-[18px] border border-line bg-surface px-4 py-2 text-left shadow-pop hover:bg-hover"
    >
      <span className="text-accent">
        <Icon name="plus" size={20} />
      </span>
      <span className="min-w-0">
        <span className="block font-semibold">
          {COMMAND} <span className="font-normal text-muted">{t('make.command')}</span>
        </span>
        <span className="block truncate text-sm text-muted">{t('make.commandExample')}</span>
      </span>
    </button>
  )
}
