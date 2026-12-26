import {
  freshCondition,
  isComplete,
  isSortable,
  needsValue,
  opLabel,
  opsOf,
  shownAs,
} from '@simple/chat-core'
import type { Condition, Field, FilterOp, Sort, Table, ViewConfig } from '@simple/contracts'
import { MAX_CONDITIONS } from '@simple/contracts/table-values'
import { useState } from 'react'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Button, IconButton } from '../../ui/button'
import { Picker } from '../../ui/picker'
import { Sheet } from '../../ui/sheet'
import { Txt } from '../../ui/text'
import { FilterValue } from './filter-value'

const NO_SORT = ''

const useStyles = makeStyles((look) => ({
  body: { paddingHorizontal: 18, paddingTop: 8, gap: 14 },
  one: { borderRadius: 18, padding: 10, gap: 8, backgroundColor: look.wall },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  picks: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badge: {
    position: 'absolute',
    top: 2,
    right: 0,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: look.accent,
  },
}))

const fieldOptions = (fields: readonly Field[]) =>
  fields.map(({ id, name }) => ({ value: id, label: name }))

function ConditionBox(props: {
  fields: readonly Field[]
  condition: Condition
  onChange: (next: Condition) => void
  onRemove: () => void
}) {
  const { t } = useLocale()
  const styles = useStyles()
  const { fields, condition, onChange, onRemove } = props
  const field = fields.find(({ id }) => id === condition.field)
  if (!field) return null
  const ops = opsOf(field)
  return (
    <View style={styles.one}>
      <View style={styles.line}>
        <View style={styles.picks}>
          <Picker
            label={t('data.field')}
            value={field.id}
            options={fieldOptions(fields)}
            onChange={(id) => {
              const next = fields.find((item) => item.id === id)
              if (next && next !== field) onChange(freshCondition(next))
            }}
          />
          {ops.length > 1 && (
            <Picker<FilterOp>
              label={t('data.operator')}
              value={condition.op}
              options={ops.map((op) => ({ value: op, label: t(opLabel(field, op)) }))}
              onChange={(op) =>
                onChange({
                  field: field.id,
                  op,
                  ...(needsValue(op) && { value: condition.value }),
                })
              }
            />
          )}
        </View>
        <IconButton icon="close" label={t('data.removeFilter')} onPress={onRemove} />
      </View>
      {needsValue(condition.op) && (
        <FilterValue
          key={field.id}
          field={shownAs(field)}
          value={condition.value}
          onChange={(value) => onChange({ ...condition, value })}
        />
      )}
    </View>
  )
}

type Choice = Pick<ViewConfig, 'filter' | 'sorts'>

/** Nút Lọc cạnh ô tìm, bấm vào thì trượt lên các điều kiện và cách sắp xếp. */
export function FilterButton(
  props: Choice & {
    table: Table
    sortable: boolean
    changed: boolean
    onChange: (part: Partial<Choice>) => void
    onReset: () => void
  },
) {
  const { t } = useLocale()
  const styles = useStyles()
  const [open, setOpen] = useState(false)
  const { table, filter, sorts, sortable, changed, onChange, onReset } = props
  const { conditions, match } = filter
  const count = conditions.filter(isComplete).length
  const [first] = table.fields
  const [sort] = sorts
  const put = (next: Condition[]) => onChange({ filter: { match, conditions: next } })
  const sortBy = (next: Sort | undefined) => onChange({ sorts: next ? [next] : [] })
  return (
    <>
      <IconButton
        icon="filter"
        label={count > 0 ? `${t('data.filter')}, ${count}` : t('data.filter')}
        onPress={() => setOpen(true)}
        badge={
          count > 0 && (
            <View style={styles.badge} pointerEvents="none">
              <Txt size={11} weight={700} tone="onAccent">
                {count}
              </Txt>
            </View>
          )
        }
      />
      {open && (
        <Sheet title={t('data.filter')} onClose={() => setOpen(false)}>
          <View style={styles.body}>
            {conditions.length > 1 && (
              <View style={styles.line}>
                <Picker
                  label={t('data.match')}
                  value={match}
                  options={[
                    { value: 'all', label: t('data.matchAll') },
                    { value: 'any', label: t('data.matchAny') },
                  ]}
                  onChange={(next) => onChange({ filter: { match: next, conditions } })}
                />
              </View>
            )}
            {conditions.map((condition, index) => (
              <ConditionBox
                // biome-ignore lint/suspicious/noArrayIndexKey: điều kiện không có mã riêng
                key={`${index}-${condition.field}`}
                fields={table.fields}
                condition={condition}
                onChange={(next) => put(conditions.map((item, at) => (at === index ? next : item)))}
                onRemove={() => put(conditions.filter((_, at) => at !== index))}
              />
            ))}
            {first && conditions.length < MAX_CONDITIONS && (
              <Button
                small
                variant="secondary"
                icon="plus"
                onPress={() => put([...conditions, freshCondition(first)])}
              >
                {t('data.addFilter')}
              </Button>
            )}
            {sortable && (
              <>
                <Txt size={18} weight={700}>
                  {t('data.sort')}
                </Txt>
                <View style={styles.picks}>
                  <Picker
                    label={t('data.field')}
                    value={sort?.field ?? NO_SORT}
                    options={[
                      { value: NO_SORT, label: t('data.sortNone') },
                      ...fieldOptions(table.fields.filter(isSortable)),
                    ]}
                    onChange={(field) =>
                      sortBy(field ? { field, desc: sort?.desc ?? false } : undefined)
                    }
                  />
                  {sort && (
                    <Picker
                      label={t('data.direction')}
                      value={sort.desc ? 'down' : 'up'}
                      options={[
                        { value: 'up', label: t('data.sortUp') },
                        { value: 'down', label: t('data.sortDown') },
                      ]}
                      onChange={(next) => sortBy({ ...sort, desc: next === 'down' })}
                    />
                  )}
                </View>
              </>
            )}
            {changed && (
              <Button small variant="quiet" onPress={onReset}>
                {t('data.resetFilter')}
              </Button>
            )}
          </View>
        </Sheet>
      )}
    </>
  )
}
