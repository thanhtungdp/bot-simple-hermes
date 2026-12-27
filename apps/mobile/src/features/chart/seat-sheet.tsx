import {
  type Box,
  bossOf,
  boxName,
  editSeat,
  HIDDEN_ISSUES,
  issueText,
  moveSeat,
  removeSeat,
  setLead,
} from '@simple/chat-core'
import type { Seat } from '@simple/contracts'
import { type ReactNode, useState } from 'react'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { ActionRow, Sheet } from '../../ui/sheet'
import { Txt } from '../../ui/text'
import { toast } from '../../ui/toast'
import { Toggle } from '../../ui/toggle'
import { PickSheet } from '../data/pick-sheet'
import { HolderChip, HolderFace } from './holder-face'
import { Reach } from './reach'
import { SeatText } from './seat-text'
import { useChartEdit, useEditing, useHolders, useIssues, useShownChart } from './use-chart'

const useStyles = makeStyles((look) => ({
  body: { paddingHorizontal: 22, paddingTop: 10, gap: 16 },
  choice: {
    minHeight: 56,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: look.fieldLine,
    backgroundColor: look.field,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  holder: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1 },
  part: { gap: 6 },
  issue: { flexDirection: 'row', alignItems: 'center', gap: 8 },
}))

function Part({ label, children }: { label: string; children: ReactNode }) {
  const styles = useStyles()
  return (
    <View style={styles.part}>
      <Txt size={14} weight={600}>
        {label}
      </Txt>
      {children}
    </View>
  )
}

/** Ô bấm vào thì trượt lên danh sách để chọn. */
function Choice(props: { label: string; face?: ReactNode; text: string; onPress: () => void }) {
  const styles = useStyles()
  const { muted } = useLook()
  return (
    <Press
      accessibilityLabel={`${props.label}, ${props.text}`}
      onPress={props.onPress}
      style={styles.choice}
    >
      {props.face}
      <Txt weight={600} numberOfLines={1} style={styles.grow}>
        {props.text}
      </Txt>
      <Icon name="chevronDown" size={18} color={muted} />
    </Press>
  )
}

const NOWHERE = 'none'
const EMPTY = 'empty'

function Editing({ seat }: { seat: Seat }) {
  const { t } = useLocale()
  const { edit } = useChartEdit()
  const chart = useShownChart()
  const { directory, holderOf } = useHolders()
  const [picking, setPicking] = useState<'holder' | 'place'>()
  const holder = holderOf(seat.holderId)
  const boxes: Box[] = chart.departments.flatMap(({ id, teams }) => [
    { departmentId: id, teamId: null },
    ...teams.map((team) => ({ departmentId: id, teamId: team.id })),
  ])
  const keyOf = ({ departmentId, teamId }: Box) => teamId ?? departmentId ?? NOWHERE
  const done = () => setPicking(undefined)
  return (
    <>
      <Choice
        label={t('chart.pickHolder')}
        face={<HolderFace holder={holder} />}
        text={holder?.name ?? t('chart.pickHolder')}
        onPress={() => setPicking('holder')}
      />
      <SeatText key={seat.id} seat={seat} />
      <Part label={t('chart.place')}>
        <Choice
          label={t('chart.place')}
          text={boxName(chart, seat) || t('chart.placeNone')}
          onPress={() => setPicking('place')}
        />
      </Part>
      {seat.departmentId && (
        <Toggle
          label={t('chart.lead', { name: boxName(chart, seat) })}
          value={seat.lead}
          onChange={(lead) => {
            if (lead && holder?.kind === 'bot') toast(t('chart.botLead'))
            else edit((now) => setLead(now, seat.id, lead))
          }}
        />
      )}
      {picking === 'holder' && (
        <PickSheet
          title={t('chart.pickHolder')}
          items={[
            ...(seat.holderId ? [{ id: EMPTY, label: t('chart.clearHolder') }] : []),
            // Bot không đứng đầu được, nên ghế trưởng chỉ có người để chọn.
            ...directory
              .filter(({ kind }) => !seat.lead || kind === 'person')
              .map((one) => ({ id: one.id, label: one.name, view: <HolderChip holder={one} /> })),
          ]}
          selected={seat.holderId ? [seat.holderId] : []}
          onClose={done}
          onPick={(id) => {
            done()
            edit((now) => editSeat(now, seat.id, { holderId: id === EMPTY ? null : id }))
          }}
        />
      )}
      {picking === 'place' && (
        <PickSheet
          title={t('chart.place')}
          items={[
            { id: NOWHERE, label: t('chart.placeNone') },
            ...boxes.map((box) => ({ id: keyOf(box), label: boxName(chart, box) })),
          ]}
          selected={[keyOf(seat)]}
          onClose={done}
          onPick={(id) => {
            done()
            const box = boxes.find((item) => keyOf(item) === id)
            edit((now) => moveSeat(now, seat.id, box ?? { departmentId: null, teamId: null }))
          }}
        />
      )}
    </>
  )
}

function Reading({ seat }: { seat: Seat }) {
  const { t } = useLocale()
  const styles = useStyles()
  const chart = useShownChart()
  const holder = useHolders().holderOf(seat.holderId)
  return (
    <>
      <View style={styles.holder}>
        <HolderFace holder={holder} size={44} />
        <Txt weight={600} numberOfLines={1} style={styles.grow}>
          {holder?.name ?? t('chart.empty')}
        </Txt>
      </View>
      {seat.goal !== '' && (
        <Part label={t('chart.goal')}>
          <Txt>{seat.goal}</Txt>
        </Part>
      )}
      {seat.duties.length > 0 && (
        <Part label={t('chart.duties')}>
          {seat.duties.map((duty, index) => (
            <Txt key={duty}>{`${index + 1}. ${duty}`}</Txt>
          ))}
        </Part>
      )}
      {seat.departmentId && (
        <Part label={t('chart.place')}>
          <Txt>{boxName(chart, seat)}</Txt>
        </Part>
      )}
    </>
  )
}

/** Chi tiết của ghế đang chọn. */
export function SeatSheet({ seatId }: { seatId: string }) {
  const { t } = useLocale()
  const styles = useStyles()
  const { danger } = useLook()
  const editing = useEditing()
  const chart = useShownChart()
  const { holderOf } = useHolders()
  const { edit, close } = useChartEdit()
  const issues = useIssues()
    .flatMap(({ all }) => all)
    .filter((issue) => issue.seatId === seatId && HIDDEN_ISSUES.includes(issue.kind))
  const seat = chart.seats.find(({ id }) => id === seatId)
  if (!seat) return null
  const boss = bossOf(chart, seat)
  const holder = holderOf(seat.holderId)
  const remove = () => {
    close()
    edit((now) => removeSeat(now, seatId))
    toast(t('chart.seatRemoved', { name: seat.title }))
  }
  return (
    <Sheet title={seat.title} actions={holder && <Reach holder={holder} />} onClose={close}>
      <View style={styles.body}>
        {editing &&
          issues.map((issue) => (
            <View key={`${issue.kind} ${issue.duty}`} style={styles.issue}>
              <Icon name="alert" size={18} color={danger} />
              <Txt size={14} tone="danger" style={styles.grow}>
                {issueText(t, issue)}
              </Txt>
            </View>
          ))}
        {editing ? <Editing seat={seat} /> : <Reading seat={seat} />}
        {seat.departmentId && (
          <Part label={t('chart.reportsTo')}>
            <Txt>
              {boss
                ? [boss.title, holderOf(boss.holderId)?.name].filter(Boolean).join(', ')
                : t('chart.reportsNone')}
            </Txt>
          </Part>
        )}
      </View>
      {editing && <ActionRow danger icon="trash" label={t('chart.removeSeat')} onPress={remove} />}
    </Sheet>
  )
}
