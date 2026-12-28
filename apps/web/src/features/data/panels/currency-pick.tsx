import { CURRENCIES, type Currency, symbolOf } from '@simple/contracts/table-values'
import { Select, type SelectOption } from '@simple/ui-web'
import { useMemo } from 'react'
import { useLocale } from '../../../app/locale'

/** `auto` là để trống, chỉ có ở cột công thức: đơn vị theo các cột tiền được dùng. */
const AUTO = 'auto'

/** Chọn đơn vị tiền. Tên đơn vị lấy từ trình duyệt nên có sẵn cả hai thứ tiếng. */
export function CurrencyPick(props: {
  value: Currency | null
  auto?: string
  onChange: (value: Currency | null) => void
}) {
  const { t, locale } = useLocale()
  const { value, auto, onChange } = props
  const options = useMemo<SelectOption<string>[]>(() => {
    const names = new Intl.DisplayNames([locale], { type: 'currency' })
    return CURRENCIES.map((code) => {
      const symbol = symbolOf(code)
      const name = names.of(code) ?? code
      return { value: code, label: `${code}${symbol === code ? '' : ` ${symbol}`}, ${name}` }
    })
  }, [locale])
  return (
    <Select
      label={t('data.currency')}
      options={auto === undefined ? options : [{ value: AUTO, label: auto }, ...options]}
      value={value ?? AUTO}
      onChange={(next) => onChange(next === AUTO ? null : (next as Currency))}
    />
  )
}
