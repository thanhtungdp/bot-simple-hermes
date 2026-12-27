import { toInput } from '@simple/chat-core'
import type { CellInput, CellValue, Table } from '@simple/contracts'
import { isFixed } from '@simple/contracts/table-values'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useTask } from '../../lib/use-task'
import { useLocale } from '../../state/locale'
import { useLook } from '../../state/theme'
import { Button } from '../../ui/button'
import { BottomBar, Card, Screen } from '../../ui/screen'
import { toast } from '../../ui/toast'
import { FieldInput } from './field-input'
import { useTable, useTableRows, useWarmLinks } from './use-data'

const presetOf = (text: string | undefined): Record<string, CellInput> => {
  try {
    return JSON.parse(text ?? '{}')
  } catch {
    return {}
  }
}

function Draft({ table, preset }: { table: Table; preset: Record<string, CellInput> }) {
  const { t } = useLocale()
  const rows = useTableRows(table.id)
  useWarmLinks(table)
  const [cells, setCells] = useState(preset as Record<string, CellValue>)
  const [bad, setBad] = useState<Record<string, boolean>>({})
  const { busy, run } = useTask()
  const fields = table.fields.filter((field) => !isFixed(field))
  const save = () =>
    run(async () => {
      const wrong = fields.find(({ id }) => bad[id])
      if (wrong) return toast(t('data.notRead', { name: wrong.name }))
      const filled = Object.entries(cells).flatMap(([id, value]) =>
        fields.some((field) => field.id === id) ? [[id, toInput(value)]] : [],
      )
      const id = await rows.add(Object.fromEntries(filled))
      // Mở luôn dòng vừa tạo, để thấy số tự tăng và gọi bot được ngay.
      if (id) router.replace({ pathname: '/row/[id]', params: { id, tableId: table.id } })
    })
  return (
    <View style={{ flex: 1 }}>
      <Screen title={t('data.addRow')}>
        <Card>
          {fields.map((field) => (
            <FieldInput
              key={field.id}
              live
              editable
              field={field}
              value={cells[field.id]}
              onChange={(value) => setCells((now) => ({ ...now, [field.id]: value }))}
              onBad={(wrong) => setBad((now) => ({ ...now, [field.id]: wrong }))}
            />
          ))}
        </Card>
      </Screen>
      <BottomBar>
        <Button loading={busy} onPress={save}>
          {t('data.saveRow')}
        </Button>
      </BottomBar>
    </View>
  )
}

/** Điền xong mới tạo dòng, nên bấm nhầm không để lại dòng trống và bot chỉ được gọi khi đã đủ. */
export function NewRecordScreen() {
  const { tableId, preset } = useLocalSearchParams<{ tableId: string; preset?: string }>()
  const { accent } = useLook()
  const table = useTable(tableId)
  if (table) return <Draft table={table} preset={presetOf(preset)} />
  return (
    <Screen fill title="">
      <ActivityIndicator color={accent} />
    </Screen>
  )
}
