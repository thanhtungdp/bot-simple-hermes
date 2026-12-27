import { addDepartment, addSeat, changesOf, cleanName, tidyChart } from '@simple/chat-core'
import { Button, cx, Icon, IconButton, PopupButton, PopupItem, toast } from '@simple/ui-web'
import { useMemo, useState } from 'react'
import { useStore } from 'zustand'
import { useLocale } from '../../app/locale'
import { useChartEdit, useChartModel, useEditing, useShownChart } from './chart-context'
import { IssuesButton } from './issues-button'
import { NameDialog } from './name-dialog'
import { PublishDialog } from './publish-dialog'
import { useChartView } from './use-view'

function ModeSwitch() {
  const { t } = useLocale()
  const { ui } = useChartModel()
  const editing = useEditing()
  return (
    <fieldset className="flex min-w-0 rounded-full bg-secondary p-1">
      <legend className="sr-only">{t('chart.mode')}</legend>
      {[false, true].map((mode) => (
        <button
          key={String(mode)}
          type="button"
          aria-pressed={editing === mode}
          onClick={() => ui.setState({ editing: mode })}
          className={cx(
            'min-h-9 flex-1 rounded-full px-4 text-sm font-semibold whitespace-nowrap',
            editing === mode ? 'bg-surface text-accent' : 'text-muted',
          )}
        >
          {t(mode ? 'chart.draft' : 'chart.live')}
        </button>
      ))}
    </fieldset>
  )
}

function AddButton() {
  const { t } = useLocale()
  const { edit, open } = useChartEdit()
  const { show, showDepartment } = useChartView()
  const [naming, setNaming] = useState(false)
  /** Thẻ mới chỉ có trên nền sau lần vẽ tới. */
  const after = (action: () => void) => requestAnimationFrame(() => requestAnimationFrame(action))
  return (
    <>
      <PopupButton
        label={t('chart.add')}
        align="end"
        className="w-60"
        trigger={<IconButton icon="plus" label={t('chart.add')} />}
      >
        {(close) => (
          <>
            <PopupItem
              leading={<Icon name="building" size={18} />}
              onClick={() => {
                close()
                setNaming(true)
              }}
            >
              {t('chart.addDepartment')}
            </PopupItem>
            <PopupItem
              leading={<Icon name="user" size={18} />}
              onClick={() => {
                close()
                edit((chart) => {
                  const box = { departmentId: null, teamId: null }
                  const next = addSeat(chart, box, { title: t('chart.newSeat') })
                  const { id } = next
                  open(id)
                  if (id) after(() => show(id, true))
                  return next.chart
                })
              }}
            >
              {t('chart.addSeat')}
            </PopupItem>
          </>
        )}
      </PopupButton>
      {naming && (
        <NameDialog
          title={t('chart.addDepartment')}
          value=""
          onClose={() => setNaming(false)}
          onSave={(name) =>
            edit((chart) => {
              const next = addDepartment(chart, cleanName(name))
              const { id } = next
              if (id) after(() => showDepartment(id))
              return next.chart
            })
          }
        />
      )}
    </>
  )
}

function EditTools() {
  const { t } = useLocale()
  const { model } = useChartModel()
  const { edit, undo } = useChartEdit()
  const { fit } = useChartView()
  const canUndo = useStore(model.store, ({ past }) => past.length > 0)
  const hasAny = useShownChart().departments.length > 0
  return (
    <div className="flex">
      <IssuesButton />
      <IconButton icon="undo" label={t('chart.undo')} disabled={!canUndo} onClick={undo} />
      <IconButton
        icon="tidy"
        label={t('chart.tidy')}
        disabled={!hasAny}
        onClick={() => {
          edit(tidyChart)
          requestAnimationFrame(() => requestAnimationFrame(() => fit()))
          toast(t('chart.tidied'))
        }}
      />
      <AddButton />
    </div>
  )
}

function PublishButton() {
  const { t } = useLocale()
  const { model } = useChartModel()
  const chart = useStore(model.store, (state) => state.chart)
  const [reviewing, setReviewing] = useState(false)
  const changes = useMemo(() => (chart?.draft ? changesOf(chart.live, chart.draft) : []), [chart])
  return (
    <>
      <Button
        disabled={changes.length === 0}
        onClick={() => setReviewing(true)}
        className="whitespace-nowrap"
      >
        {t('chart.publish')}
        {changes.length > 0 && ` (${changes.length})`}
      </Button>
      {reviewing && <PublishDialog changes={changes} onClose={() => setReviewing(false)} />}
    </>
  )
}

/** Hẹp thì hai hàng: các nút nhỏ ở trên, chuyển bản và Công bố ở dưới. */
export function ChartHeader() {
  const { t } = useLocale()
  const { model, canEdit } = useChartModel()
  const editing = useEditing()
  const saving = useStore(model.store, (state) => state.saving)
  return (
    <header className="@container shrink-0 border-b border-line">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 pr-3 pl-5 @min-[680px]:h-16 @min-[680px]:flex-nowrap">
        <h1 className="text-xl font-bold">{t('nav.chart')}</h1>
        {canEdit && (
          <div className="order-3 flex w-full items-center gap-3 @min-[680px]:order-none @min-[680px]:w-auto">
            <div className="min-w-0 flex-1">
              <ModeSwitch />
            </div>
            {editing && (
              <span className="@min-[680px]:hidden">
                <PublishButton />
              </span>
            )}
          </div>
        )}
        <span role="status" className="min-w-0 flex-1 truncate text-right text-sm text-muted">
          {saving === 'stuck' && t('chart.stuck')}
          {saving === 'waiting' && t('chart.waiting')}
        </span>
        {editing && (
          <>
            <EditTools />
            <span className="hidden @min-[680px]:block">
              <PublishButton />
            </span>
          </>
        )}
      </div>
    </header>
  )
}
