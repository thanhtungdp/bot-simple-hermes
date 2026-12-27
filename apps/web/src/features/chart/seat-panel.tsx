import {
  type Box,
  bossOf,
  boxName,
  editSeat,
  HIDDEN_ISSUES,
  issuesOf,
  issueText,
  moveSeat,
  removeSeat,
  setLead,
} from '@simple/chat-core'
import type { Seat } from '@simple/contracts'
import { Button, Icon, PopupButton, Select, Switch, toast } from '@simple/ui-web'
import type { ReactNode } from 'react'
import { useLocale } from '../../app/locale'
import { Panel } from '../data/panels/panel'
import { PickList } from '../data/pick-list'
import { useChartEdit, useChartModel, useEditing, useOpened, useShownChart } from './chart-context'
import { HolderFace } from './holders'
import { boxKey } from './nodes'
import { Reach } from './reach'
import { SeatText } from './seat-text'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-0.5 text-sm font-semibold">{label}</h3>
      {children}
    </div>
  )
}

function HolderPick({ seat }: { seat: Seat }) {
  const { t } = useLocale()
  const { edit } = useChartEdit()
  const { directory, holderOf } = useChartModel()
  const holder = holderOf(seat.holderId)
  const sit = (holderId: string | null) => edit((chart) => editSeat(chart, seat.id, { holderId }))
  return (
    <PopupButton
      label={t('chart.pickHolder')}
      trigger={
        <button
          type="button"
          className="flex min-h-15 w-full items-center gap-3 rounded-2xl border border-line bg-row px-3 text-left hover:bg-hover"
        >
          <HolderFace holder={holder} />
          <span className="min-w-0 flex-1 truncate font-semibold">
            {holder?.name ?? t('chart.pickHolder')}
          </span>
          <span className="text-muted">
            <Icon name="chevronDown" size={18} />
          </span>
        </button>
      }
    >
      {(close) => (
        <>
          <PickList
            label={t('chart.pickHolder')}
            // Bot không đứng đầu được, nên ghế trưởng chỉ có người để chọn.
            items={directory
              .filter(({ kind }) => !seat.lead || kind === 'person')
              .map((one) => ({
                id: one.id,
                label: one.name,
                view: (
                  <span className="flex min-w-0 items-center gap-2.5">
                    <HolderFace holder={one} size={28} />
                    <span className="truncate">{one.name}</span>
                  </span>
                ),
              }))}
            selected={seat.holderId ? [seat.holderId] : []}
            onPick={(id) => {
              sit(id)
              close()
            }}
          />
          {seat.holderId && (
            <Button
              variant="quiet"
              className="mt-1 w-full"
              onClick={() => {
                sit(null)
                close()
              }}
            >
              {t('chart.clearHolder')}
            </Button>
          )}
        </>
      )}
    </PopupButton>
  )
}

function PlaceFields({ seat }: { seat: Seat }) {
  const { t } = useLocale()
  const { edit } = useChartEdit()
  const chart = useShownChart()
  const isBot = useChartModel().holderOf(seat.holderId)?.kind === 'bot'
  const boxes: Box[] = chart.departments.flatMap(({ id, teams }) => [
    { departmentId: id, teamId: null },
    ...teams.map((team) => ({ departmentId: id, teamId: team.id })),
  ])
  return (
    <>
      <Select
        label={t('chart.place')}
        value={boxKey(seat.departmentId, seat.teamId)}
        options={[
          { value: boxKey(null, null), label: t('chart.placeNone') },
          ...boxes.map((box) => ({
            value: boxKey(box.departmentId, box.teamId),
            label: boxName(chart, box),
          })),
        ]}
        onChange={(key) => {
          const box = boxes.find((item) => boxKey(item.departmentId, item.teamId) === key)
          edit((now) => moveSeat(now, seat.id, box ?? { departmentId: null, teamId: null }))
        }}
      />
      {seat.departmentId && (
        <Switch
          label={t('chart.lead', { name: boxName(chart, seat) })}
          checked={seat.lead}
          onChange={(lead) => {
            if (lead && isBot) toast(t('chart.botLead'))
            else edit((now) => setLead(now, seat.id, lead))
          }}
        />
      )}
    </>
  )
}

/** Chi tiết của ghế đang chọn. */
export function SeatPanel() {
  const { t } = useLocale()
  const editing = useEditing()
  const opened = useOpened()
  const chart = useShownChart()
  const { holderOf } = useChartModel()
  const { edit, open } = useChartEdit()
  const seat = chart.seats.find(({ id }) => id === opened)
  if (!seat) return null
  const holder = holderOf(seat.holderId)
  const boss = bossOf(chart, seat)
  const bossName = holderOf(boss?.holderId ?? null)?.name
  const issues = editing
    ? issuesOf(chart, (id) => holderOf(id)?.kind === 'bot').filter(
        ({ seatId, kind }) => seatId === seat.id && HIDDEN_ISSUES.includes(kind),
      )
    : []
  return (
    <Panel
      title={seat.title}
      actions={holder && <Reach holder={holder} />}
      onClose={() => open(null)}
    >
      {editing ? (
        <HolderPick seat={seat} />
      ) : (
        <div className="flex items-center gap-3">
          <HolderFace holder={holder} size={44} />
          <span className="min-w-0 flex-1 truncate font-semibold">
            {holder?.name ?? t('chart.empty')}
          </span>
        </div>
      )}
      {issues.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-sm text-danger">
          {issues.map((issue) => (
            <li key={`${issue.kind} ${issue.duty}`} className="flex gap-2">
              <Icon name="alert" size={18} />
              {issueText(t, issue)}
            </li>
          ))}
        </ul>
      )}
      {editing ? (
        <>
          <SeatText key={seat.id} seat={seat} />
          <PlaceFields seat={seat} />
        </>
      ) : (
        <>
          {seat.goal && <Row label={t('chart.goal')}>{seat.goal}</Row>}
          {seat.duties.length > 0 && (
            <Row label={t('chart.duties')}>
              <ol className="list-decimal pl-5">
                {seat.duties.map((duty) => (
                  <li key={duty}>{duty}</li>
                ))}
              </ol>
            </Row>
          )}
          {seat.departmentId && <Row label={t('chart.place')}>{boxName(chart, seat)}</Row>}
        </>
      )}
      {seat.departmentId && (
        <Row label={t('chart.reportsTo')}>
          {boss ? [boss.title, bossName].filter(Boolean).join(', ') : t('chart.reportsNone')}
        </Row>
      )}
      {editing && (
        <Button
          variant="quiet"
          icon="trash"
          className="-ml-5 self-start text-danger"
          onClick={() => {
            edit((now) => removeSeat(now, seat.id))
            open(null)
            toast(t('chart.seatRemoved', { name: seat.title }))
          }}
        >
          {t('chart.removeSeat')}
        </Button>
      )}
    </Panel>
  )
}
