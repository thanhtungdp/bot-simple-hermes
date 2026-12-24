import { PROVIDER_LOGOS } from '@simple/brand'
import type { SignInProvider } from '@simple/contracts'
import { Button, ProviderLogo } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useOrganization } from '../../app/organization'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from './form-error'

/** Các cách đăng nhập khác. Cách nào máy chủ chưa cấu hình thì không hiện. */
export function OtherWays({ next, onCode }: { next: string; onCode: (() => void) | undefined }) {
  const { t } = useLocale()
  const { providers, mail } = useOrganization().organization
  const { busy, error, run } = useTask()
  if (!providers.length && !mail) return null
  const leave = (provider: SignInProvider) =>
    run(async () => {
      const { url } = await api.signInWith(provider, next)
      location.assign(url)
    })
  return (
    <div className="mt-5 flex flex-col gap-3">
      <div className="flex items-center gap-3 text-sm text-muted">
        <span className="h-px flex-1 bg-line" />
        {t('login.or')}
        <span className="h-px flex-1 bg-line" />
      </div>
      {providers.map((provider) => (
        <Button key={provider} variant="secondary" disabled={busy} onClick={() => leave(provider)}>
          <ProviderLogo provider={provider} />
          {t('login.with', { provider: PROVIDER_LOGOS[provider].name })}
        </Button>
      ))}
      {mail && onCode && (
        <Button variant="secondary" icon="mail" onClick={onCode}>
          {t('login.withCode')}
        </Button>
      )}
      <FormError message={error ? describeError(t, error) : undefined} />
    </div>
  )
}
