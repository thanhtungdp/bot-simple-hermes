import { isComplete } from '@simple/chat-core'
import { PopupButton } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { FilterRows, type FilterRowsProps } from './filter-rows'
import { ToolButton } from './tool-button'

export function FilterMenu(props: Omit<FilterRowsProps, 'empty'>) {
  const { t } = useLocale()
  return (
    <PopupButton
      label={t('data.filter')}
      align="end"
      className="w-[min(640px,calc(100vw-24px))]"
      doneLabel={t('data.apply')}
      trigger={
        <ToolButton
          icon="filter"
          count={props.filter.conditions.filter(isComplete).length}
          label={t('data.filter')}
        />
      }
    >
      {() => <FilterRows {...props} viewed empty={t('data.noFilter')} />}
    </PopupButton>
  )
}
