import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { Switch as BaseSwitch } from '@base-ui/react/switch'
import type { ReactNode } from 'react'
import { cx } from '../cx'
import { Icon } from './icon'

interface ToggleProps {
  label: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

const ROW =
  'flex min-h-11 cursor-pointer items-center gap-3 has-data-disabled:cursor-not-allowed has-data-disabled:opacity-55'

export function Checkbox({ label, checked, onChange, disabled }: ToggleProps) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: ô tích của Base UI nằm bên trong nhãn
    <label className={ROW}>
      <BaseCheckbox.Root
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        className="grid size-6 shrink-0 place-items-center rounded-lg border-[1.5px] border-field-line bg-field data-checked:border-accent data-checked:bg-accent"
      >
        <BaseCheckbox.Indicator className="text-on-accent">
          <Icon name="check" size={16} />
        </BaseCheckbox.Indicator>
      </BaseCheckbox.Root>
      {label}
    </label>
  )
}

export function Switch({ label, checked, onChange, disabled }: ToggleProps) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: công tắc của Base UI nằm bên trong nhãn
    <label className={`${ROW} justify-between`}>
      {label}
      <BaseSwitch.Root
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        className="flex h-7 w-12 shrink-0 items-center rounded-full bg-field-line p-0.5 transition-colors data-checked:bg-accent"
      >
        <BaseSwitch.Thumb className="size-6 rounded-full bg-surface transition-transform data-checked:translate-x-5" />
      </BaseSwitch.Root>
    </label>
  )
}

const GRID = {
  2: 'max-[599px]:grid max-[599px]:grid-cols-2',
  4: 'max-[599px]:grid max-[599px]:grid-cols-4',
  fit: 'grid! grid-cols-[repeat(auto-fill,minmax(104px,1fr))]',
}

export interface CardOption<T extends string> {
  value: T
  label: string
  preview: ReactNode
}

export function RadioCards<T extends string>(props: {
  label: string
  options: readonly CardOption<T>[]
  value: T
  onChange: (value: T) => void
  /** Ẩn chữ khi hình xem trước đã đủ rõ. Trình đọc màn hình vẫn đọc nhãn. */
  hideLabels?: boolean
  /** Khi phía trên đã có tiêu đề nói rõ. */
  hideLegend?: boolean
  /** Chia đều theo số cột trên điện thoại, để không có thẻ lẻ ở hàng cuối. `fit` là lưới tự chia. */
  columns?: 2 | 4 | 'fit'
}) {
  return (
    <fieldset>
      <legend className={props.hideLegend ? 'sr-only' : 'mb-1.5 text-sm font-semibold'}>
        {props.label}
      </legend>
      <RadioGroup
        value={props.value}
        onValueChange={(value) => props.onChange(value as T)}
        aria-label={props.label}
        className={cx('flex flex-wrap gap-2', props.columns && GRID[props.columns])}
      >
        {props.options.map((option) => (
          <Radio.Root
            key={option.value}
            value={option.value}
            aria-label={option.label}
            className="flex min-h-11 min-w-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-line bg-surface p-2 text-[13px] data-checked:border-accent data-checked:font-semibold"
          >
            {option.preview}
            {!props.hideLabels && option.label}
          </Radio.Root>
        ))}
      </RadioGroup>
    </fieldset>
  )
}
