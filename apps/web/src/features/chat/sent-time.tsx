import { clockTime } from '@simple/i18n'
import { Icon } from '@simple/ui-web'
import { useLocale } from '../../app/locale'

/** Tin của mình có thêm dấu đang gửi hoặc đã gửi, rộng y nhau nên lúc gửi xong không bị nhích chỗ. */
export function Time(props: {
  at: string
  spoken?: boolean | undefined
  state?: 'clock' | 'check'
}) {
  const { at, spoken, state } = props
  const { locale, t } = useLocale()
  return (
    <time dateTime={at} className="float-right mt-1.5 ml-3 text-[0.74em] opacity-65 select-none">
      {spoken && (
        <span
          role="img"
          aria-label={t('call.spoken')}
          title={t('call.spoken')}
          className="mr-1 inline-block align-[-2px]"
        >
          <Icon name="phone" size={12} />
        </span>
      )}
      {clockTime(at, locale)}
      {state && (
        <span
          role="img"
          aria-label={state === 'clock' ? t('message.sending') : undefined}
          aria-hidden={state === 'check'}
          title={t(state === 'clock' ? 'message.sending' : 'message.sent')}
          className="ml-1 inline-block align-[-2px]"
        >
          <Icon name={state} size={13} />
        </span>
      )}
    </time>
  )
}
