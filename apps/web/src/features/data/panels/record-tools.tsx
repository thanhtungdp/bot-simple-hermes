import { cx, type HoldAction, IconButton } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { type RecordMode, setRecordMode } from '../record-mode'

/** Các nút trên đầu khung chi tiết. Khung rộng thì bày hết ra, khung hẹp thì gom vào nút ba chấm. */
export function RecordTools(props: {
  quick: HoldAction[]
  onMore: ((button: HTMLElement) => void) | undefined
  /** Trống khi màn hình quá hẹp để đổi chỗ mở. */
  mode: RecordMode | undefined
}) {
  const { t } = useLocale()
  const { quick, onMore, mode } = props
  return (
    <div className="flex shrink-0 items-center">
      {quick.map(({ icon, label, danger, onClick }) => (
        <IconButton
          key={label}
          icon={icon}
          label={label}
          onClick={onClick}
          className={cx('size-10', danger ? 'text-danger' : 'text-muted')}
        />
      ))}
      {mode && (
        <IconButton
          icon={mode === 'center' ? 'panel' : 'window'}
          label={t(mode === 'center' ? 'data.openAs.side' : 'data.openAs.center')}
          onClick={() => setRecordMode(mode === 'center' ? 'side' : 'center')}
          className="size-10 text-muted"
        />
      )}
      {onMore && (
        <IconButton
          icon="more"
          label={t('data.moreRow')}
          onClick={(event) => onMore(event.currentTarget)}
          className="size-10 text-muted"
        />
      )}
    </div>
  )
}
