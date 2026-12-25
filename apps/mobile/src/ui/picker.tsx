import { useState } from 'react'
import { useLook } from '../state/theme'
import { Button } from './button'
import { Icon } from './icon'
import { Press } from './press'
import { Sheet } from './sheet'
import { Txt } from './text'

/** Nút hiện lựa chọn đang dùng, bấm vào thì trượt lên danh sách. */
export function Picker<T extends string>(props: {
  label: string
  value: T
  options: { value: T; label: string }[]
  disabled?: boolean
  onChange: (value: T) => void
}) {
  const { accent } = useLook()
  const [open, setOpen] = useState(false)
  const { label, value, options, disabled = false, onChange } = props
  return (
    <>
      <Button
        small
        variant="secondary"
        icon="chevronDown"
        disabled={disabled}
        onPress={() => setOpen(true)}
      >
        {options.find((option) => option.value === value)?.label ?? label}
      </Button>
      {open && (
        <Sheet title={label} onClose={() => setOpen(false)}>
          {options.map((option) => (
            <Press
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: option.value === value }}
              onPress={() => {
                setOpen(false)
                onChange(option.value)
              }}
              style={{
                minHeight: 52,
                paddingHorizontal: 22,
                flexDirection: 'row',
                alignItems: 'center',
              }}
            >
              <Txt weight={option.value === value ? 600 : 400} style={{ flex: 1 }}>
                {option.label}
              </Txt>
              {option.value === value && <Icon name="check" size={18} color={accent} />}
            </Press>
          ))}
        </Sheet>
      )}
    </>
  )
}
