import { isGroupable } from '@simple/chat-core'
import { type Field, MAX_GROUP_LEVELS, type Sort } from '@simple/contracts'
import { Button, PopupButton } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { SortList } from './sort-list'
import { ToolButton } from './tool-button'

/** Gom các dòng của lưới theo tối đa ba cột lồng nhau. */
export function GroupMenu(props: {
  fields: readonly Field[]
  groups: readonly Sort[]
  onChange: (groups: Sort[]) => void
  onFoldAll: (all: boolean) => void
}) {
  const { t } = useLocale()
  const { groups, onFoldAll } = props
  return (
    <PopupButton
      label={t('data.group')}
      align="end"
      className="w-[min(440px,calc(100vw-24px))]"
      doneLabel={t('data.apply')}
      trigger={<ToolButton icon="group" count={groups.length} label={t('data.group')} />}
    >
      {() => (
        <div className="flex flex-col gap-3">
          <SortList
            fields={props.fields.filter(isGroupable)}
            sorts={groups}
            max={MAX_GROUP_LEVELS}
            addLabel={t('data.addGroup')}
            removeLabel={t('data.removeGroup')}
            onChange={props.onChange}
          />
          {groups.length > 0 && (
            <div className="flex gap-2 border-t border-line pt-3">
              <Button variant="quiet" onClick={() => onFoldAll(true)}>
                {t('data.foldAll')}
              </Button>
              <Button variant="quiet" onClick={() => onFoldAll(false)}>
                {t('data.unfoldAll')}
              </Button>
            </div>
          )}
        </div>
      )}
    </PopupButton>
  )
}
