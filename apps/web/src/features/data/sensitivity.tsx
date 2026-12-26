import { labelLook } from '@simple/chat-core'
import type { Sensitivity } from '@simple/contracts'
import { SENSITIVITIES } from '@simple/contracts/table-values'
import { Icon, Select } from '@simple/ui-web'
import { useLocale } from '../../app/locale'

/** Dấu nhỏ cạnh tên bảng hoặc cột có nhãn. */
export function SensitivityMark({
  item,
  size = 14,
}: {
  item: { sensitivity: Sensitivity }
  size?: number
}) {
  const { t } = useLocale()
  const look = labelLook(item)
  if (!look) return null
  return (
    <span role="img" aria-label={t(look.name)} title={t(look.hint)} className="shrink-0 text-muted">
      <Icon name={look.icon} size={size} />
    </span>
  )
}

export function SensitivityPick(props: {
  value: Sensitivity
  /** Cột đầu tiên là tên của dòng, không đặt Mật được. */
  isPrimary?: boolean
  onChange: (level: Sensitivity) => void
}) {
  const { t } = useLocale()
  const { value, isPrimary, onChange } = props
  const look = labelLook({ sensitivity: value })
  return (
    <div>
      <Select<Sensitivity>
        label={t('data.label.title')}
        options={SENSITIVITIES.filter((level) => !(isPrimary && level === 'secret')).map(
          (level) => ({ value: level, label: t(`data.label.${level}`) }),
        )}
        value={value}
        onChange={onChange}
      />
      {look && <p className="mt-1.5 text-[13px] text-muted">{t(look.hint)}</p>}
    </div>
  )
}
