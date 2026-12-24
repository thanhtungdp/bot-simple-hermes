import type { Message, Quote } from '@simple/contracts'
import { QUOTE_LENGTH } from '@simple/contracts/limits'
import { previewOf } from '@simple/i18n'
import { Icon, IconButton } from '@simple/ui-web'
import { Link } from 'react-router'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { messagePath } from '../../lib/paths'

export const quoteOf = ({ id, seq, sender, text, files, expiresAt, erased }: Message): Quote => ({
  id,
  seq,
  sender,
  text: text.slice(0, QUOTE_LENGTH),
  files: files.slice(0, 1),
  expiresAt,
  erased,
})

function useQuoteText({ text, files, erased, expiresAt }: Quote): string {
  const { t } = useLocale()
  const gone = erased || (expiresAt !== null && Date.parse(expiresAt) <= Date.now())
  return gone ? t('message.erased') : previewOf({ text, files }, t)
}

const BLOCK =
  'mb-1.5 block min-w-0 rounded-xl border-l-3 border-current/50 bg-current/8 py-1 pr-3 pl-2.5'

function QuoteBody({ quote }: { quote: Quote }) {
  const { t } = useLocale()
  const me = useMe()
  return (
    <>
      <span className="block truncate text-[0.87em] font-semibold">
        {quote.sender.id === me.id ? t('chat.you') : quote.sender.name}
      </span>
      <span className="line-clamp-2 text-[0.93em] whitespace-normal opacity-80">
        {useQuoteText(quote)}
      </span>
    </>
  )
}

/** Tin được trích dẫn, nằm trên đầu tin trả lời. Bấm vào thì về tin gốc. */
export function QuoteBlock({ message, quote }: { message: Message; quote: Quote }) {
  const { t } = useLocale()
  // Tin gốc có thể nằm ở luồng khác. Chưa tải tới thì coi như ở cùng chỗ.
  const place = useChat(
    (state) => state.messages[message.conversationId]?.find(({ id }) => id === quote.id) ?? message,
  )
  return (
    <Link
      to={messagePath({ ...place, seq: quote.seq })}
      aria-label={t('quote.open', { name: quote.sender.name })}
      className={BLOCK}
    >
      <QuoteBody quote={quote} />
    </Link>
  )
}

/** Tin chưa gửi xong thì chưa bấm được. */
export const PendingQuote = ({ quote }: { quote: Quote }) => (
  <span className={BLOCK}>
    <QuoteBody quote={quote} />
  </span>
)

/** Ngay trên ô nhập, cho biết đang trả lời tin nào. */
export function QuoteStrip({ draftKey }: { draftKey: string }) {
  const engine = useEngine()
  const quote = useChat((state) => state.quotes[draftKey])
  if (!quote) return null
  return <Strip quote={quote} onCancel={() => engine.drafts.setQuote(draftKey, null)} />
}

function Strip({ quote, onCancel }: { quote: Quote; onCancel: () => void }) {
  const { t } = useLocale()
  const me = useMe()
  const { sender } = quote
  return (
    <div className="pane mb-2 flex animate-pop items-center gap-3 rounded-2xl border border-line py-1 pr-1 pl-4">
      <span className="text-accent">
        <Icon name="reply" size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold text-accent">
          {sender.id === me.id ? t('quote.self') : t('quote.replying', { name: sender.name })}
        </span>
        <span className="block truncate text-sm text-muted">{useQuoteText(quote)}</span>
      </span>
      <IconButton icon="close" label={t('quote.cancel')} onClick={onCancel} />
    </div>
  )
}
