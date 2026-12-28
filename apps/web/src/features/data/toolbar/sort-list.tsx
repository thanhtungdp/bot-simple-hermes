import { fieldOption } from '@simple/chat-core'
import type { Field, Sort } from '@simple/contracts'
import { Button, IconButton, Select } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'

/** Các cột nối tiếp nhau, mỗi cột có chiều riêng. Dùng cho sắp xếp và gom nhóm. */
export function SortList(props: {
  /** Các cột chọn được. */
  fields: readonly Field[]
  sorts: readonly Sort[]
  max: number
  addLabel: string
  removeLabel: string
  onChange: (sorts: Sort[]) => void
}) {
  const { t } = useLocale()
  const { fields, sorts, onChange } = props
  const isUsed = (id: string) => sorts.some(({ field }) => field === id)
  const replace = (index: number, next: Sort) =>
    onChange(sorts.map((item, at) => (at === index ? next : item)))
  const free = fields.find(({ id }) => !isUsed(id))
  return (
    <>
      {sorts.map((sort, index) => (
        <div key={sort.field} className="flex flex-wrap items-center gap-2">
          <Select
            compact
            label={t('data.field')}
            options={fields
              .filter(({ id }) => id === sort.field || !isUsed(id))
              .map((field) => fieldOption(field))}
            value={sort.field}
            onChange={(field) => replace(index, { ...sort, field })}
          />
          <Select
            compact
            label={t('data.direction')}
            options={[
              { value: 'up', label: t('data.sortUp') },
              { value: 'down', label: t('data.sortDown') },
            ]}
            value={sort.desc ? 'down' : 'up'}
            onChange={(next) => replace(index, { ...sort, desc: next === 'down' })}
          />
          <IconButton
            icon="close"
            label={props.removeLabel}
            className="ml-auto text-muted"
            onClick={() => onChange(sorts.filter((_, at) => at !== index))}
          />
        </div>
      ))}
      {free && sorts.length < props.max && (
        <Button
          variant="secondary"
          icon="plus"
          className="self-start"
          onClick={() => onChange([...sorts, { field: free.id, desc: false }])}
        >
          {props.addLabel}
        </Button>
      )}
    </>
  )
}
