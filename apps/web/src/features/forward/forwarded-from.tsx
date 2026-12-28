import type { Message } from '@simple/contracts'
import { Icon } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { BotText } from '../chat/bot-text'

/** Dòng đầu của tin được chuyển tiếp, cho biết ai viết ra nó. */
export function ForwardedFrom({ from }: { from: Message['forwardedFrom'] | undefined }) {
  const { t } = useLocale()
  if (!from) return null
  return (
    <p className="mb-0.5 flex min-w-0 items-center gap-1 text-[0.87em] opacity-75 select-none">
      <Icon name="forward" size={14} />
      <span className="truncate">{t('message.forwardedFrom', { name: from.name })}</span>
    </p>
  )
}

/** Chữ của bot nằm trong bong bóng của mình: thêm nền riêng, vì bảng và đoạn mã có màu theo nền sáng. */
export const ForwardedBotText = ({ text }: { text: string }) => (
  <div className="mt-1 rounded-xl bg-bubble-them px-3 py-2 whitespace-normal text-ink">
    <BotText text={text} />
  </div>
)
