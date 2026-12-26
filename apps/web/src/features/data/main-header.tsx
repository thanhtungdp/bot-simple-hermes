import { IconButton } from '@simple/ui-web'
import type { ReactNode } from 'react'
import { useLocale } from '../../app/locale'

export function MainHeader(props: {
  title: string
  above?: string
  /** Chỉ có trên màn hình hẹp, nơi danh sách bảng nằm ở trang riêng. */
  onBack: (() => void) | undefined
  onSettings?: () => void
  children?: ReactNode
}) {
  const { t } = useLocale()
  return (
    <header className="flex shrink-0 items-center gap-2 px-5 pt-3 pb-2">
      {props.onBack && (
        <IconButton
          icon="back"
          label={t('common.back')}
          onClick={props.onBack}
          className="-ml-3 text-muted"
        />
      )}
      <div className="min-w-0 flex-1">
        {props.above && <p className="truncate text-[13px] text-muted">{props.above}</p>}
        <div className="flex items-center gap-1">
          <h1 className="truncate text-2xl font-bold">{props.title}</h1>
          {props.onSettings && (
            <IconButton
              icon="tune"
              label={t('data.tableSettings')}
              onClick={props.onSettings}
              className="size-9 text-muted"
            />
          )}
        </div>
      </div>
      {props.children}
    </header>
  )
}
