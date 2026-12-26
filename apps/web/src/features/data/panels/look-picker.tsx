import type { Look } from '@simple/contracts'
import { CHOICE_COLORS, LOOK_ICONS } from '@simple/contracts/table-values'
import { cx, Icon, PopupButton, PopupItem } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { choiceStyle } from '../choice-chip'
import { LookIcon } from '../look-icon'

/** Bấm vào icon để đổi hình và màu. Chọn là lưu ngay. */
export function LookPicker(props: {
  look: Look
  /** Đang tự chọn theo tên. */
  auto: boolean
  onChange: (look: Look | null) => void
}) {
  const { t } = useLocale()
  const { look, auto, onChange } = props
  return (
    <PopupButton
      label={t('data.look')}
      className="w-84 p-3"
      trigger={
        <button
          type="button"
          aria-label={t('data.look')}
          title={t('data.look')}
          className="rounded-xl outline-offset-2 hover:brightness-95"
        >
          <LookIcon look={look} size="large" />
        </button>
      }
    >
      {(close) => (
        <div className="flex flex-col gap-3">
          <div className="flex justify-between">
            {CHOICE_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={t(`data.color.${color}`)}
                title={t(`data.color.${color}`)}
                aria-pressed={color === look.color}
                onClick={() => onChange({ ...look, color })}
                style={choiceStyle(color)}
                className={cx(
                  'grid size-9 place-items-center rounded-full',
                  color === look.color && 'outline-2 outline-accent',
                )}
              >
                {color === look.color && <Icon name="check" size={18} />}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {LOOK_ICONS.map((icon, index) => (
              <button
                key={icon}
                type="button"
                aria-label={t('data.iconNumber', { number: index + 1 })}
                aria-pressed={icon === look.icon}
                onClick={() => {
                  onChange({ ...look, icon })
                  close()
                }}
                style={icon === look.icon ? choiceStyle(look.color) : undefined}
                className="grid h-10 place-items-center rounded-xl hover:bg-hover"
              >
                <Icon name={icon} size={22} />
              </button>
            ))}
          </div>
          {!auto && (
            <PopupItem
              leading={<Icon name="retry" size={18} />}
              onClick={() => {
                onChange(null)
                close()
              }}
            >
              {t('data.lookAuto')}
            </PopupItem>
          )}
        </div>
      )}
    </PopupButton>
  )
}
