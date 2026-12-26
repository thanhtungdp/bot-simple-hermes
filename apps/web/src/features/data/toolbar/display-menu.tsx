import { columnType, fieldOption, groupFields, TYPE_ICONS } from '@simple/chat-core'
import type { Field, View, ViewConfig } from '@simple/contracts'
import { cx, Icon, PopupButton, Select, Switch } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { type RecordMode, setRecordMode, useRecordMode } from '../record-mode'
import { ToolButton } from './tool-button'

const MODES = [
  { mode: 'side', icon: 'panel' },
  { mode: 'center', icon: 'window' },
] as const

/** Mở dòng ở bên phải hay giữa màn hình. Chỉ đổi trên máy của mình. */
function OpenMode() {
  const { t } = useLocale()
  const current = useRecordMode()
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] font-semibold text-muted">{t('data.openAs')}</legend>
      <div className="flex gap-1 rounded-full bg-secondary p-1">
        {MODES.map(({ mode, icon }: { mode: RecordMode; icon: 'panel' | 'window' }) => (
          <button
            key={mode}
            type="button"
            aria-pressed={mode === current}
            onClick={() => setRecordMode(mode)}
            className={cx(
              'flex h-10 flex-1 items-center justify-center gap-2 rounded-full px-3 text-[14px] font-semibold whitespace-nowrap',
              mode === current ? 'bg-surface text-accent' : 'text-muted',
            )}
          >
            <Icon name={icon} size={18} />
            {t(`data.openAs.${mode}`)}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** Cột nào hiện, chia nhóm theo cột nào, và cách mở một dòng. */
export function DisplayMenu(props: {
  view: View
  fields: readonly Field[]
  config: ViewConfig
  onChange: (part: Partial<ViewConfig>) => void
}) {
  const { t } = useLocale()
  const { view, fields, config, onChange } = props
  const { hidden } = config
  const groups = groupFields(view.type, fields)
  const others = fields.slice(1)
  return (
    <PopupButton
      label={t('data.display')}
      align="end"
      className="w-80 px-4 py-3"
      trigger={
        <ToolButton
          icon="eye"
          count={others.filter(({ id }) => hidden.includes(id)).length}
          label={t('data.display')}
        />
      }
    >
      {() => (
        <div className="flex flex-col gap-3">
          <OpenMode />
          {groups.length > 0 && (
            <Select
              label={t(view.type === 'calendar' ? 'data.dateBy' : 'data.groupBy')}
              options={groups.map(fieldOption)}
              value={config.by ?? groups[0]?.id ?? ''}
              onChange={(by) => onChange({ by })}
            />
          )}
          {others.length > 0 && (
            <div>
              <h3 className="text-[13px] font-semibold text-muted">{t('data.shownFields')}</h3>
              {others.map(({ id, name, type, formula }) => (
                <Switch
                  key={id}
                  label={
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="text-muted">
                        <Icon name={TYPE_ICONS[columnType({ type, formula })]} size={18} />
                      </span>
                      <span className="truncate">{name}</span>
                    </span>
                  }
                  checked={!hidden.includes(id)}
                  onChange={(on) =>
                    onChange({
                      hidden: on ? hidden.filter((item) => item !== id) : [...hidden, id],
                    })
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}
    </PopupButton>
  )
}
