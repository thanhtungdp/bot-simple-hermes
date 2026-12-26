import { BRAND_NAME } from '@simple/brand'
import { LOCALES } from '@simple/i18n'
import { cx } from '@simple/ui-web'
import type { ReactNode } from 'react'
import { useLocale } from '../../app/locale'
import { OrganizationLogo, useOrganization } from '../../app/organization'

export function AuthLayout({
  title,
  lead,
  wide,
  children,
}: {
  title: string
  lead?: string
  /** Rộng hơn, cho trang có nhiều ô nhập. */
  wide?: boolean
  children: ReactNode
}) {
  const { locale, setLocale } = useLocale()
  const { organization } = useOrganization()
  return (
    <main className="flex min-h-full flex-col items-center justify-center gap-6 wall px-4 py-10">
      <div className="flex items-center gap-3">
        <OrganizationLogo size={48} />
        <span className="text-2xl font-bold">{organization.name || BRAND_NAME}</span>
      </div>
      <section
        className={cx(
          'w-full rounded-[28px] bg-surface p-6 shadow-pop sm:p-8',
          wide ? 'max-w-160' : 'max-w-105',
        )}
      >
        <h1 className="text-xl font-bold">{title}</h1>
        {lead && <p className="mt-1 whitespace-pre-line text-muted">{lead}</p>}
        <div className="mt-6">{children}</div>
      </section>
      <div className="flex gap-1">
        {LOCALES.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={locale === id}
            onClick={() => setLocale(id)}
            className={cx(
              'min-h-11 rounded-full px-4 text-sm',
              locale === id ? 'bg-surface font-semibold' : 'text-muted hover:bg-hover',
            )}
          >
            {name}
          </button>
        ))}
      </div>
    </main>
  )
}
