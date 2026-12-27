import { CHANNEL_SOLIDS } from '@simple/brand'
import { type Box, editDepartment, removeBox } from '@simple/chat-core'
import { DEPARTMENT_COLORS, type Department, MAX_TEAMS } from '@simple/contracts'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Press } from '../../ui/press'
import { ActionRow, Sheet } from '../../ui/sheet'
import { toast } from '../../ui/toast'
import { Toggle } from '../../ui/toggle'
import { useChartEdit, useShownChart } from './use-chart'

const useStyles = makeStyles((look) => ({
  top: { paddingHorizontal: 22 },
  colors: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  color: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  ring: { borderRadius: 18, padding: 3, borderWidth: 2, borderColor: 'transparent' },
  chosen: { borderColor: look.ink },
  dot: { width: 24, height: 24, borderRadius: 12 },
}))

/** Đổi tên, đổi màu, thêm tổ và xóa một khung. */
export function FrameSheet({ box }: { box: Box }) {
  const { t } = useLocale()
  const styles = useStyles()
  const { edit, open, close } = useChartEdit()
  const department = useShownChart().departments.find(({ id }) => id === box.departmentId)
  const team = department?.teams.find(({ id }) => id === box.teamId)
  if (!department || (box.teamId && !team)) return null
  const { id } = department
  const { name } = team ?? department
  const change = (value: Partial<Department>) => edit((chart) => editDepartment(chart, id, value))
  return (
    <Sheet title={name} onClose={close}>
      <ActionRow
        icon="pencil"
        label={t('chart.rename')}
        onPress={() => open({ kind: 'rename', box })}
      />
      {!team && (
        <>
          {department.teams.length < MAX_TEAMS && (
            <ActionRow
              icon="plus"
              label={t('chart.addTeam')}
              onPress={() => open({ kind: 'addTeam', departmentId: id })}
            />
          )}
          <View style={styles.top}>
            <Toggle
              icon="users"
              label={t('chart.isTop')}
              value={department.top}
              onChange={(top) => change({ top })}
            />
          </View>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={t('chart.color')}
            style={styles.colors}
          >
            {DEPARTMENT_COLORS.map((color) => (
              <Press
                key={color}
                round
                accessibilityRole="radio"
                accessibilityLabel={t(`chart.color.${color}`)}
                accessibilityState={{ checked: department.color === color }}
                onPress={() => change({ color })}
                style={styles.color}
              >
                <View style={[styles.ring, department.color === color && styles.chosen]}>
                  <View style={[styles.dot, { backgroundColor: CHANNEL_SOLIDS[color] }]} />
                </View>
              </Press>
            ))}
          </View>
        </>
      )}
      <ActionRow
        danger
        icon="trash"
        label={t('chart.remove')}
        onPress={() => {
          close()
          edit((chart) => removeBox(chart, box))
          toast(t('chart.removed', { name }))
        }}
      />
    </Sheet>
  )
}
