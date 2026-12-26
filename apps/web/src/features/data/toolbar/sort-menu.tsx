import type { Field, Sort } from '@simple/contracts'
import { Button, IconButton, PopupButton, Select } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { fieldOption } from '../panels/field-types'
import { ToolButton } from './tool-button'

const MAX_SORTS = 3

export function SortMenu(props: {
  fields: readonly Field[]
  sorts: readonly Sort[]
  onChange: (sorts: Sort[]) => void
}) {
  const { t } = useLocale()
  const { sorts, onChange } = props
  const fields = props.fields.filter(({ type }) => type !== 'link')
  const replace = (index: number, next: Sort) =>
    onChange(sorts.map((item, at) => (at === index ? next : item)))
  const free = fields.find(({ id }) => !sorts.some(({ field }) => field === id))
  return (
    <PopupButton
      label={t('data.sort')}
      align="end"
      className="w-[min(440px,calc(100vw-24px))] p-4"
      trigger={
        <ToolButton icon="sort" count={sorts.length}>
          {t('data.sort')}
        </ToolButton>
      }
    >
      {() => (
        <div className="flex flex-col gap-3">
          {sorts.length === 0 && <p className="text-muted">{t('data.noSort')}</p>}
          {sorts.map((sort, index) => (
            <div key={sort.field} className="flex flex-wrap items-center gap-2">
              <Select
                compact
                label={t('data.field')}
                options={fields.map(fieldOption)}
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
                label={t('data.removeSort')}
                className="ml-auto text-muted"
                onClick={() => onChange(sorts.filter((_, at) => at !== index))}
              />
            </div>
          ))}
          {free && sorts.length < MAX_SORTS && (
            <Button
              variant="secondary"
              icon="plus"
              className="self-start"
              onClick={() => onChange([...sorts, { field: free.id, desc: false }])}
            >
              {t('data.addSort')}
            </Button>
          )}
        </div>
      )}
    </PopupButton>
  )
}
