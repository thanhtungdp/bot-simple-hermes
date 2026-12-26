import { NOT_READABLE, readTyped, shownAs } from '@simple/chat-core'
import type { Condition, Field, Filter, FilterOp } from '@simple/contracts'
import { MAX_CONDITIONS } from '@simple/contracts/table-values'
import { Button, cx, IconButton, PopupButton, Select } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useLinkSearch, usePeopleItems } from '../cell-picker'
import { ChoiceChip } from '../choice-chip'
import { editText } from '../grid/cell-input'
import { fieldOption } from '../panels/field-types'
import { PickList } from '../pick-list'
import { freshCondition, isComplete, needsValue, opLabel, opsOf } from './filter-ops'
import { ToolButton } from './tool-button'

const listOf = (value: Condition['value']) =>
  (Array.isArray(value) ? value : value === undefined ? [] : [value]).map(String)

/** Chọn một hoặc nhiều mục: lựa chọn, người hoặc dòng ở bảng khác. */
function ManyValues({ field, value, onChange }: ValueProps) {
  const { t } = useLocale()
  const people = usePeopleItems()
  const { items: linked, search } = useLinkSearch(field.type === 'link' ? field.linkTableId : null)
  const [names, setNames] = useState<Record<string, string>>({})
  const ids = listOf(value)
  const items =
    field.type === 'person'
      ? people
      : field.type === 'link'
        ? linked?.map(({ id, title }) => ({ id, label: title ?? '' }))
        : field.choices.map((choice) => ({
            id: choice.id,
            label: choice.name,
            view: <ChoiceChip choice={choice} />,
          }))
  const labelOf = (id: string) => items?.find((item) => item.id === id)?.label ?? names[id] ?? '…'
  return (
    <PopupButton
      label={field.name}
      trigger={
        <button
          type="button"
          className={cx(
            'h-10 max-w-52 truncate rounded-full border-[1.5px] border-line px-4 text-[13px] font-semibold',
            ids.length === 0 && 'text-muted',
          )}
        >
          {ids.length > 0 ? ids.map(labelOf).join(', ') : t('data.pickValue')}
        </button>
      }
    >
      {() => (
        <PickList
          label={field.name}
          items={items}
          selected={ids}
          onSearch={field.type === 'link' ? search : undefined}
          onPick={(id) => {
            setNames({ ...names, [id]: labelOf(id) })
            onChange(ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id])
          }}
        />
      )}
    </PopupButton>
  )
}

interface ValueProps {
  field: Field
  value: Condition['value']
  onChange: (value: Condition['value']) => void
}

function TypedValue({ field, value, onChange }: ValueProps) {
  const { t, locale } = useLocale()
  const [text, setText] = useState(() => editText(field, value as string, locale))
  const read = readTyped(field, text)
  // Gõ xong một nhịp mới lọc, để không hỏi máy chủ theo từng phím.
  useEffect(() => {
    if (read === NOT_READABLE) return
    const next = (read ?? undefined) as Condition['value']
    if (next === value) return
    const timer = setTimeout(() => onChange(next), 300)
    return () => clearTimeout(timer)
  }, [text])
  return (
    <input
      aria-label={t('data.value')}
      aria-invalid={read === NOT_READABLE}
      placeholder={field.type === 'date' ? t('data.dateFormat') : t('data.value')}
      value={text}
      onChange={(event) => setText(event.target.value)}
      className="h-10 w-40 rounded-full border-[1.5px] border-line bg-surface px-4 text-[14px] outline-accent aria-invalid:border-danger"
    />
  )
}

function Value(props: ValueProps) {
  const { t } = useLocale()
  const { field, value, onChange } = props
  if (field.type === 'check') {
    return (
      <Select
        compact
        label={t('data.value')}
        options={[
          { value: 'true', label: t('data.checked') },
          { value: 'false', label: t('data.unchecked') },
        ]}
        value={value === false ? 'false' : 'true'}
        onChange={(next) => onChange(next === 'true')}
      />
    )
  }
  if (['select', 'person', 'link'].includes(field.type)) return <ManyValues {...props} />
  return <TypedValue {...props} />
}

export function FilterMenu(props: {
  fields: readonly Field[]
  filter: Filter
  onChange: (filter: Filter) => void
}) {
  const { t } = useLocale()
  const { fields, filter, onChange } = props
  const { conditions, match } = filter
  const put = (next: Condition[]) => onChange({ match, conditions: next })
  const replace = (index: number, next: Condition) =>
    put(conditions.map((item, at) => (at === index ? next : item)))
  const [first] = fields
  return (
    <PopupButton
      label={t('data.filter')}
      align="end"
      className="w-[min(640px,calc(100vw-24px))] p-4"
      trigger={
        <ToolButton icon="filter" count={conditions.filter(isComplete).length}>
          {t('data.filter')}
        </ToolButton>
      }
    >
      {() => (
        <div className="flex flex-col gap-3">
          {conditions.length > 1 && (
            <Select
              compact
              label={t('data.match')}
              options={[
                { value: 'all', label: t('data.matchAll') },
                { value: 'any', label: t('data.matchAny') },
              ]}
              value={match}
              onChange={(next) => onChange({ match: next, conditions })}
            />
          )}
          {conditions.length === 0 && <p className="text-muted">{t('data.noFilter')}</p>}
          {conditions.map((condition, index) => {
            const field = fields.find(({ id }) => id === condition.field)
            if (!field) return null
            return (
              <div key={`${index}-${field.id}`} className="flex flex-wrap items-center gap-2">
                <Select
                  compact
                  label={t('data.field')}
                  options={fields.map(fieldOption)}
                  value={field.id}
                  onChange={(id) => {
                    const next = fields.find((item) => item.id === id)
                    if (next) replace(index, freshCondition(next))
                  }}
                />
                {opsOf(field).length > 1 && (
                  <Select<FilterOp>
                    compact
                    label={t('data.operator')}
                    options={opsOf(field).map((op) => ({
                      value: op,
                      label: t(opLabel(field, op)),
                    }))}
                    value={condition.op}
                    onChange={(op) =>
                      replace(index, {
                        ...condition,
                        op,
                        value: needsValue(op) ? condition.value : undefined,
                      })
                    }
                  />
                )}
                {needsValue(condition.op) && (
                  <Value
                    field={shownAs(field)}
                    value={condition.value}
                    onChange={(value) => replace(index, { ...condition, value })}
                  />
                )}
                <IconButton
                  icon="close"
                  label={t('data.removeFilter')}
                  className="ml-auto text-muted"
                  onClick={() => put(conditions.filter((_, at) => at !== index))}
                />
              </div>
            )
          })}
          {first && conditions.length < MAX_CONDITIONS && (
            <Button
              variant="secondary"
              icon="plus"
              className="self-start"
              onClick={() => put([...conditions, freshCondition(first)])}
            >
              {t('data.addFilter')}
            </Button>
          )}
        </div>
      )}
    </PopupButton>
  )
}
