import type { AutoNumber } from '@simple/contracts'
import { autoText } from '@simple/contracts/table-values'
import { Select, TextField } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'

export const FRESH_AUTO: AutoNumber = { prefix: '', digits: 4, start: 1 }
const DIGITS = [1, 2, 3, 4, 5, 6]

/** Phần đầu, số chữ số và số bắt đầu của cột số tự tăng. */
export function AutoOptions(props: { value: AutoNumber; onChange: (value: AutoNumber) => void }) {
  const { t } = useLocale()
  const { value, onChange } = props
  return (
    <div className="flex flex-col gap-4">
      <TextField
        label={t('data.autoPrefix')}
        placeholder="DH-"
        value={value.prefix}
        maxLength={12}
        onChange={(prefix) => onChange({ ...value, prefix: prefix.replaceAll(/\s/g, '') })}
      />
      <Select
        label={t('data.autoDigits')}
        options={DIGITS.map((digits) => ({
          value: String(digits),
          label: autoText({ ...value, digits, start: 1 }, 1),
        }))}
        value={String(value.digits)}
        onChange={(digits) => onChange({ ...value, digits: Number(digits) })}
      />
      <TextField
        label={t('data.autoStart')}
        inputMode="numeric"
        value={String(value.start)}
        maxLength={9}
        onChange={(start) =>
          onChange({ ...value, start: Number(start.replaceAll(/\D/g, '')) || 0 })
        }
      />
      <p className="text-[13px] text-muted">
        {t('data.autoHint', { first: autoText(value, 1), second: autoText(value, 2) })}
      </p>
    </div>
  )
}
