import {
  addDepartment,
  addSeat,
  addTeam,
  boxName,
  editDepartment,
  editSeat,
  renameTeam,
} from '@simple/chat-core'
import type { Chart } from '@simple/contracts'
import { View } from 'react-native'
import { useStore } from 'zustand'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { ActionRow, Sheet } from '../../ui/sheet'
import { Txt } from '../../ui/text'
import { PickSheet } from '../data/pick-sheet'
import type { ChartSheet } from './chart-space'
import { FrameSheet } from './frame-sheet'
import { IssuesSheet, PublishSheet } from './list-sheets'
import { NameSheet } from './name-sheet'
import { SeatSheet } from './seat-sheet'
import { useChartEdit, useHolders, useShownChart, useSpace } from './use-chart'

const useStyles = makeStyles(() => ({ seat: { gap: 1 } }))

/** Thêm vào sơ đồ, rồi trả về mã của thứ vừa thêm. */
function useAdd() {
  const { edit } = useChartEdit()
  return (add: (chart: Chart) => { chart: Chart; id: string | null }) => {
    let added: string | null = null
    edit((chart) => {
      const next = add(chart)
      added = next.id
      return next.chart
    })
    return added as string | null
  }
}

function AddSheet() {
  const { t } = useLocale()
  const { look } = useSpace()
  const { open, close } = useChartEdit()
  const add = useAdd()
  const seat = () => {
    const box = { departmentId: null, teamId: null }
    const seatId = add((chart) => addSeat(chart, box, { title: t('chart.newSeat') }))
    open(seatId ? { kind: 'seat', seatId } : null)
    if (seatId) requestAnimationFrame(() => look({ seatId }))
  }
  return (
    <Sheet onClose={close}>
      <ActionRow
        icon="building"
        label={t('chart.addDepartment')}
        onPress={() => open({ kind: 'addDepartment' })}
      />
      <ActionRow icon="user" label={t('chart.addSeat')} onPress={seat} />
    </Sheet>
  )
}

/** Bấm vào một người chưa có ghế thì chọn một ghế trống cho họ. */
function SeatPick({ holderId }: { holderId: string }) {
  const { t } = useLocale()
  const styles = useStyles()
  const { edit, close } = useChartEdit()
  const chart = useShownChart()
  const holder = useHolders().holderOf(holderId)
  if (!holder) return null
  const seats = chart.seats.filter(
    (seat) => !seat.holderId && !(seat.lead && holder.kind === 'bot'),
  )
  return (
    <PickSheet
      title={t('chart.pickSeat', { name: holder.name })}
      none={t('chart.noEmptySeat')}
      items={seats.map((seat) => {
        const place = boxName(chart, seat) || t('chart.placeNone')
        return {
          id: seat.id,
          label: `${seat.title}, ${place}`,
          view: (
            <View style={styles.seat}>
              <Txt weight={600} numberOfLines={1}>
                {seat.title}
              </Txt>
              <Txt size={14} tone="muted" numberOfLines={1}>
                {place}
              </Txt>
            </View>
          ),
        }
      })}
      selected={[]}
      onClose={close}
      onPick={(seatId) => {
        close()
        edit((now) => editSeat(now, seatId, { holderId }))
      }}
    />
  )
}

function Naming({ sheet }: { sheet: ChartSheet }) {
  const { t } = useLocale()
  const { look } = useSpace()
  const { edit, close } = useChartEdit()
  const add = useAdd()
  const chart = useShownChart()
  if (sheet.kind === 'addDepartment') {
    return (
      <NameSheet
        title={t('chart.addDepartment')}
        onClose={close}
        onSave={(name) => {
          const departmentId = add((now) => addDepartment(now, name))
          if (departmentId) requestAnimationFrame(() => look({ departmentId }))
        }}
      />
    )
  }
  if (sheet.kind === 'addTeam') {
    return (
      <NameSheet
        title={t('chart.addTeam')}
        onClose={close}
        onSave={(name) => edit((now) => addTeam(now, sheet.departmentId, name))}
      />
    )
  }
  if (sheet.kind !== 'rename') return null
  const { departmentId, teamId } = sheet.box
  const department = chart.departments.find(({ id }) => id === departmentId)
  const box = teamId ? department?.teams.find(({ id }) => id === teamId) : department
  if (!box) return null
  return (
    <NameSheet
      title={t('chart.rename')}
      value={box.name}
      onClose={close}
      onSave={(name) =>
        edit((now) =>
          teamId ? renameTeam(now, teamId, name) : editDepartment(now, box.id, { name }),
        )
      }
    />
  )
}

/** Tấm trượt đang mở, nếu có. */
export function ChartSheets() {
  const sheet = useStore(useSpace().ui, (state) => state.sheet)
  if (!sheet) return null
  switch (sheet.kind) {
    case 'seat':
      return <SeatSheet key={sheet.seatId} seatId={sheet.seatId} />
    case 'menu':
      return <FrameSheet box={sheet.box} />
    case 'pick':
      return <SeatPick holderId={sheet.holderId} />
    case 'add':
      return <AddSheet />
    case 'issues':
      return <IssuesSheet />
    case 'publish':
      return <PublishSheet />
    default:
      return <Naming key={sheet.kind} sheet={sheet} />
  }
}
