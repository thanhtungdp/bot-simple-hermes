import { cx } from '@simple/ui-web'

/** Hai lựa chọn nhỏ nằm cạnh nhau, đủ gọn để đứng chung dòng với tiêu đề. */
export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  className?: string
}) {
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
          onClick={() => onChange(option.value)}
          className={cx(
            'min-h-8 flex-1 rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap max-[599px]:min-h-9 max-[599px]:px-3.5',
            option.value === value ? 'bg-surface text-accent' : 'text-muted hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  )
}
