import type { Look } from '@simple/contracts'
import { IconButton } from '@simple/ui-web'
import type { ReactNode } from 'react'
import { useLocale } from '../../app/locale'
import { LookIcon } from './look-icon'
import { setSidebarOpen, useSidebarOpen } from './sidebar-store'

export function MainHeader(props: {
  title: string
  look?: Look
  above?: string
  /** Dấu cạnh tên. */
  mark?: ReactNode
  /** Chỉ có trên màn hình hẹp, nơi danh sách bảng nằm ở trang riêng. */
  onBack: (() => void) | undefined
  onSettings?: () => void
  children?: ReactNode
}) {
  const { t } = useLocale()
  const open = useSidebarOpen()
  return (
    <header className="flex shrink-0 items-center gap-2 px-5 pt-3 pb-2 max-[599px]:gap-1 max-[599px]:px-3 max-[599px]:pt-2 max-[599px]:pb-1">
      {props.onBack && (
        <IconButton
          icon="back"
          label={t('common.back')}
          onClick={props.onBack}
          className="-ml-3 text-muted max-[599px]:-ml-1.5"
        />
      )}
      {!props.onBack && !open && (
        <IconButton
          icon="barLeft"
          label={t('data.showSidebar')}
          onClick={() => setSidebarOpen(true)}
          className="-ml-3 text-muted"
        />
      )}
      {props.look && (
        <span className="max-[599px]:hidden">
          <LookIcon look={props.look} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        {props.above && (
          <p className="truncate text-[13px] text-muted max-[599px]:hidden">{props.above}</p>
        )}
        <div className="flex items-center gap-1">
          <h1 className="truncate text-2xl font-bold max-[599px]:text-xl">{props.title}</h1>
          {props.mark}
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
