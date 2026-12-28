import { cx, Icon, type IconName } from '@simple/ui-web'
import { useLocale } from '../../app/locale'

/** Hai lựa chọn nhỏ nằm cạnh nhau, đủ gọn để đứng chung dòng với tiêu đề. */
export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string
  options: readonly {
    value: T
    label: string
    icon?: IconName
    /** Có mục mới ở lựa chọn đang khuất. */
    news?: boolean
  }[]
  value: T
  onChange: (value: T) => void
  className?: string
}) {
  const { t } = useLocale()
  return (
    <fieldset
      aria-label={label}
      className={cx('flex min-w-0 rounded-full bg-secondary p-0.75', className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          aria-label={option.news ? t('work.news', { name: option.label }) : undefined}
          onClick={() => onChange(option.value)}
          className={cx(
            'relative flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap max-[599px]:min-h-9 max-[599px]:px-3.5',
            option.value === value ? 'bg-surface text-accent' : 'text-muted hover:text-ink',
          )}
        >
          {option.icon && <Icon name={option.icon} size={16} />}
          {option.label}
          {option.news && (
            <span className="absolute top-0.5 right-1.5 size-2 rounded-full bg-accent" />
          )}
        </button>
      ))}
    </fieldset>
  )
}
