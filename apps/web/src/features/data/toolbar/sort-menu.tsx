import { isSortable } from '@simple/chat-core'
import type { Field, Sort } from '@simple/contracts'
import { PopupButton } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { SortList } from './sort-list'
import { ToolButton } from './tool-button'

const MAX_SORTS = 3

export function SortMenu(props: {
  fields: readonly Field[]
  sorts: readonly Sort[]
  onChange: (sorts: Sort[]) => void
}) {
  const { t } = useLocale()
  const { sorts } = props
  return (
    <PopupButton
      label={t('data.sort')}
      align="end"
      className="w-[min(440px,calc(100vw-24px))]"
      doneLabel={t('data.apply')}
      trigger={<ToolButton icon="sort" count={sorts.length} label={t('data.sort')} />}
    >
      {() => (
        <div className="flex flex-col gap-3">
          {sorts.length === 0 && <p className="text-muted">{t('data.noSort')}</p>}
          <SortList
            fields={props.fields.filter(isSortable)}
            sorts={sorts}
            max={MAX_SORTS}
            addLabel={t('data.addSort')}
            removeLabel={t('data.removeSort')}
            onChange={props.onChange}
          />
        </div>
      )}
    </PopupButton>
  )
}
