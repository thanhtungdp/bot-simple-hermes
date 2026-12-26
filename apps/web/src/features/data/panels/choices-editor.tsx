import type { NewChoice } from '@simple/contracts'
import { CHOICE_COLORS, type ChoiceColor } from '@simple/contracts/table-values'
import type { MessageKey } from '@simple/i18n'
import { Button, cx, IconButton, PopupButton } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { choiceStyle } from '../choice-chip'

/** Lựa chọn đang sửa. `key` giữ ô nhập đứng yên khi thêm bớt. */
export interface EditedChoice extends NewChoice {
  key: string
  color: ChoiceColor
}
export const freshChoice = (index: number): EditedChoice => ({
  key: crypto.randomUUID(),
  name: '',
  color: CHOICE_COLORS[(index + 1) % CHOICE_COLORS.length] ?? 'gray',
  done: false,
})

export function ChoicesEditor(props: {
  choices: readonly EditedChoice[]
  onChange: (choices: EditedChoice[]) => void
}) {
  const { t } = useLocale()
  const { choices, onChange } = props
  const patch = (key: string, change: Partial<EditedChoice>) =>
    onChange(choices.map((item) => (item.key === key ? { ...item, ...change } : item)))
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="text-sm font-semibold">{t('data.choices')}</legend>
      <p className="text-[13px] text-muted">{t('data.choicesHint')}</p>
      {choices.map((choice) => (
        <div key={choice.key} className="flex items-center gap-1.5">
          <PopupButton
            label={t('data.color')}
            className="grid grid-cols-4 gap-1 p-2"
            trigger={
              <button
                type="button"
                aria-label={t('data.color')}
                title={t('data.color')}
                className="grid size-9 shrink-0 place-items-center rounded-lg font-bold"
                style={choiceStyle(choice.color)}
              >
                A
              </button>
            }
          >
            {(close) =>
              CHOICE_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={t(`data.color.${color}` as MessageKey)}
                  aria-pressed={choice.color === color}
                  onClick={() => {
                    patch(choice.key, { color })
                    close()
                  }}
                  className="grid size-11 place-items-center rounded-lg font-bold aria-pressed:outline-2 aria-pressed:outline-accent"
                  style={choiceStyle(color)}
                >
                  A
                </button>
              ))
            }
          </PopupButton>
          <input
            aria-label={t('data.choiceName')}
            placeholder={t('data.choiceName')}
            value={choice.name}
            maxLength={80}
            onChange={(event) => patch(choice.key, { name: event.target.value })}
            className="h-11 min-w-0 flex-1 rounded-xl border-[1.5px] border-field-line bg-field px-3 outline-accent"
          />
          <button
            type="button"
            aria-pressed={choice.done}
            onClick={() => patch(choice.key, { done: !choice.done })}
            className={cx(
              'h-10 shrink-0 rounded-full border-[1.5px] px-3.5 text-[13px] font-semibold',
              choice.done ? 'border-accent bg-accent text-on-accent' : 'border-line',
            )}
          >
            {t('data.done')}
          </button>
          <IconButton
            icon="close"
            label={t('data.removeChoice')}
            className="-mr-2 text-muted"
            onClick={() => onChange(choices.filter(({ key }) => key !== choice.key))}
          />
        </div>
      ))}
      <Button
        variant="secondary"
        onClick={() => onChange([...choices, freshChoice(choices.length)])}
      >
        {t('data.addChoice')}
      </Button>
    </fieldset>
  )
}
