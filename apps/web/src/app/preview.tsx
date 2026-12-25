import { setReadOnly } from '@simple/chat-core'
import type { Access, Me } from '@simple/contracts'
import { Button, Icon } from '@simple/ui-web'
import { useNavigate } from 'react-router'
import { useLocale } from './locale'
import { useSession } from './session'

/** Đang xem app bằng quyền của người khác hoặc của một nhóm. Chỉ nằm trong bộ nhớ, tải lại là hết. */
export interface Preview extends Access {
  name: string
}

export const asPreviewed = (me: Me, { permissions }: Preview): Me => ({
  ...me,
  role: 'member',
  permissions,
})

export function usePreview() {
  const { t } = useLocale()
  const navigate = useNavigate()
  const { preview, setPreview } = useSession()
  return {
    preview,
    start: (next: Preview) => {
      setReadOnly(t('groups.previewBlocked'))
      setPreview(next)
      navigate('/')
    },
    stop: () => {
      setReadOnly(null)
      setPreview(null)
    },
  }
}

export function PreviewBar() {
  const { t } = useLocale()
  const { preview, stop } = usePreview()
  if (!preview) return null
  return (
    <div
      role="status"
      className="flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-accent px-4 py-1.5 text-sm font-semibold text-on-accent"
    >
      <span className="flex items-center gap-2">
        <Icon name="eye" size={18} />
        {t('groups.previewing', { name: preview.name })}
      </span>
      <Button variant="secondary" className="min-h-11" onClick={stop}>
        {t('groups.previewStop')}
      </Button>
    </div>
  )
}
