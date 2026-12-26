import type { Field } from '@simple/contracts'
import { PopupButton, Switch } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { ToolButton } from './tool-button'

export function HideMenu(props: {
  fields: readonly Field[]
  hidden: readonly string[]
  onChange: (hidden: string[]) => void
}) {
  const { t } = useLocale()
  const { hidden, onChange } = props
  const fields = props.fields.slice(1)
  return (
    <PopupButton
      label={t('data.hide')}
      align="end"
      className="w-72 px-4 py-2"
      trigger={
        <ToolButton icon="eyeOff" count={fields.filter(({ id }) => hidden.includes(id)).length}>
          {t('data.hide')}
        </ToolButton>
      }
    >
      {() =>
        fields.map(({ id, name }) => (
          <Switch
            key={id}
            label={<span className="min-w-0 truncate">{name}</span>}
            checked={!hidden.includes(id)}
            onChange={(on) => onChange(on ? hidden.filter((item) => item !== id) : [...hidden, id])}
          />
        ))
      }
    </PopupButton>
  )
}
