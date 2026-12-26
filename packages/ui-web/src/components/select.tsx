import { Select as Base } from '@base-ui/react/select'
import { cx } from '../cx'
import { FieldShell, fieldBox } from './field'
import { Icon, type IconName } from './icon'

export interface SelectOption<T extends string> {
  value: T
  label: string
  icon?: IconName
}

export interface SelectProps<T extends string> {
  label: string
  hint?: string
  error?: string
  options: readonly SelectOption<T>[]
  value: T
  onChange: (value: T) => void
  disabled?: boolean
  /** Nút nhỏ không có nhãn phía trên, dùng cho bộ lọc. Trình đọc màn hình vẫn đọc nhãn. */
  compact?: boolean
}

export function Select<T extends string>({
  label,
  hint,
  error,
  options,
  value,
  onChange,
  disabled,
  compact,
}: SelectProps<T>) {
  const changed = compact && value !== options[0]?.value
  const select = (
    <Base.Root
      items={options}
      value={value}
      onValueChange={(next) => next !== null && onChange(next as T)}
      disabled={disabled}
    >
      <Base.Trigger
        aria-label={
          compact ? `${label}: ${options.find((item) => item.value === value)?.label}` : undefined
        }
        className={cx(
          'flex items-center justify-between gap-2 text-left',
          compact
            ? 'h-10 rounded-full border-[1.5px] pr-2.5 pl-3.5 text-[13px] font-semibold'
            : fieldBox,
          changed ? 'border-accent text-accent' : compact && 'border-line bg-surface',
        )}
      >
        <Base.Value className="min-w-0 truncate" />
        <Base.Icon className="text-muted">
          <Icon name="chevronDown" size={18} />
        </Base.Icon>
      </Base.Trigger>
      <Base.Portal>
        <Base.Positioner sideOffset={6} alignItemWithTrigger={false} className="z-50">
          <Base.Popup className="max-h-(--available-height) min-w-(--anchor-width) animate-pop overflow-y-auto rounded-[18px] border border-line bg-surface p-1.5 shadow-pop outline-none">
            {options.map((option) => (
              <Base.Item
                key={option.value}
                value={option.value}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 outline-none data-highlighted:bg-hover data-selected:font-semibold"
              >
                {option.icon && (
                  <span className="text-muted">
                    <Icon name={option.icon} size={18} />
                  </span>
                )}
                <Base.ItemText className="flex-1">{option.label}</Base.ItemText>
                <Base.ItemIndicator className="text-accent">
                  <Icon name="check" size={18} />
                </Base.ItemIndicator>
              </Base.Item>
            ))}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  )
  if (compact) return select
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {select}
    </FieldShell>
  )
}
