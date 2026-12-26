import type { Form } from '@simple/contracts'
import { IconButton } from '@simple/ui-web'
import { useEffect, useRef } from 'react'
import { useLocale } from '../../../app/locale'
import { copyText } from '../../../lib/copy'

export function FormLink({ form }: { form: Form }) {
  const { t } = useLocale()
  // Vừa tạo xong thì người dùng đang ở nút Lưu cuối trang, kéo lên để thấy đường dẫn.
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'end' })
  }, [])
  return (
    <section ref={box} className="rounded-2xl border border-line bg-card py-2 pr-1.5 pl-4">
      <h3 className="text-[13px] text-muted">{t('form.link')}</h3>
      <div className="flex items-center">
        <span className="min-w-0 flex-1 truncate font-semibold">
          {form.url.replace(/^https?:\/\//, '')}
        </span>
        <IconButton
          icon="copy"
          label={t('form.copy')}
          onClick={() => copyText(t, form.url, t('form.copied'))}
          className="text-accent"
        />
        <IconButton
          icon="openTab"
          label={t('form.open')}
          onClick={() => window.open(form.url, '_blank', 'noopener')}
          className="text-accent"
        />
      </div>
    </section>
  )
}
