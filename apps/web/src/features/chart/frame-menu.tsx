import { addTeam, cleanName, editDepartment, removeBox, renameTeam } from '@simple/chat-core'
import { type ChartTeam, DEPARTMENT_COLORS, type Department, MAX_TEAMS } from '@simple/contracts'
import { cx, Icon, IconButton, PopupButton, PopupItem, Switch, toast } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'
import { useChartEdit, useChartModel } from './chart-context'
import { NameDialog } from './name-dialog'
import { colorOf } from './nodes'

/** Đổi tên, đổi màu, thêm tổ và xóa một khung. */
export function FrameMenu(props: { department: Department; team: ChartTeam | null }) {
  const { department, team } = props
  const { t } = useLocale()
  const { edit } = useChartEdit()
  const { app } = useChartModel()
  const [asking, setAsking] = useState<'rename' | 'team'>()
  const { id } = department
  const { name } = team ?? department
  const change = (value: Partial<Department>) => edit((chart) => editDepartment(chart, id, value))

  const remove = () => {
    edit((chart) => removeBox(chart, { departmentId: id, teamId: team?.id ?? null }))
    toast(t('chart.removed', { name }))
  }
  const save = (text: string) => {
    if (asking === 'team') edit((chart) => addTeam(chart, id, text))
    else if (team) edit((chart) => renameTeam(chart, team.id, text))
    else change({ name: text })
  }
  const button = {
    icon: 'more',
    label: t('chart.options', { name }),
    className: 'h-10 w-8',
  } as const
  if (app) {
    const box = { departmentId: id, teamId: team?.id ?? null }
    return <IconButton {...button} onClick={() => app.menu(box)} />
  }
  return (
    <>
      <PopupButton
        label={t('chart.options', { name })}
        align="end"
        className="w-72"
        trigger={<IconButton {...button} />}
      >
        {(close) => {
          const then = (action: () => void) => () => {
            close()
            action()
          }
          return (
            <>
              <PopupItem
                leading={<Icon name="pencil" size={18} />}
                onClick={then(() => setAsking('rename'))}
              >
                {t('chart.rename')}
              </PopupItem>
              {!team && (
                <>
                  {department.teams.length < MAX_TEAMS && (
                    <PopupItem
                      leading={<Icon name="plus" size={18} />}
                      onClick={then(() => setAsking('team'))}
                    >
                      {t('chart.addTeam')}
                    </PopupItem>
                  )}
                  <div className="px-3">
                    <Switch
                      label={t('chart.isTop')}
                      checked={department.top}
                      onChange={(top) => change({ top })}
                    />
                  </div>
                  <fieldset className="grid grid-cols-8 px-1.5 py-1.5">
                    <legend className="sr-only">{t('chart.color')}</legend>
                    {DEPARTMENT_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        aria-label={t(`chart.color.${color}`)}
                        aria-pressed={department.color === color}
                        onClick={() => change({ color })}
                        className="grid h-9 place-items-center rounded-lg hover:bg-hover"
                      >
                        <span
                          style={{ background: colorOf({ ...department, color }) }}
                          className={cx(
                            'grid size-6 place-items-center rounded-full text-on-signal',
                            department.color === color &&
                              'ring-2 ring-ink ring-offset-2 ring-offset-surface',
                          )}
                        />
                      </button>
                    ))}
                  </fieldset>
                </>
              )}
              <PopupItem danger leading={<Icon name="trash" size={18} />} onClick={then(remove)}>
                {t('chart.remove')}
              </PopupItem>
            </>
          )
        }}
      </PopupButton>
      {asking && (
        <NameDialog
          title={t(asking === 'team' ? 'chart.addTeam' : 'chart.rename')}
          value={asking === 'team' ? '' : name}
          onSave={(text) => save(cleanName(text))}
          onClose={() => setAsking(undefined)}
        />
      )}
    </>
  )
}
