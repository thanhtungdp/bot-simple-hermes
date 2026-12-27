import { dataApi, describeError, type ViewAudience } from '@simple/chat-core'
import type { View } from '@simple/contracts'
import { Icon, toast } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useMe } from '../../../app/session'
import { usePeopleItems } from '../cell-picker'
import { SharedName } from '../panels/share-panel'
import { PickList } from '../pick-list'
import { useDataStore } from '../use-data'
import { useSharing } from '../use-sharing'

const EVERYONE = 'everyone'
const toggle = (list: readonly string[], id: string) =>
  list.includes(id) ? list.filter((item) => item !== id) : [...list, id]

/** Chọn những nhóm và những người thấy một cách xem. Không chọn ai thì mọi người đều thấy. */
export function AudiencePick(props: { baseId: string; tableId: string; view: View }) {
  const { t } = useLocale()
  const store = useDataStore()
  const { sharing } = useSharing(props.baseId)
  const me = useMe()
  // Mình chia sẻ được thì lúc nào cũng thấy, chọn mình không đổi gì.
  const people = usePeopleItems(false).filter(({ id }) => id !== me.id)
  const [audience, setAudience] = useState<ViewAudience>(props.view)
  const { limited, groupIds, userIds } = audience
  const groups = sharing?.groups.filter(({ isDefault, personId }) => !isDefault && !personId)

  const save = async (next: Omit<ViewAudience, 'limited'>) => {
    const before = audience
    const body = { ...next, limited: next.groupIds.length + next.userIds.length > 0 }
    setAudience(body)
    try {
      setAudience(await dataApi.setAudience(props.view.id, body))
      await store.refreshTable(props.tableId)
    } catch (error) {
      setAudience(before)
      toast(describeError(t, error))
    }
  }
  return (
    <PickList
      label={t('data.audience')}
      items={
        groups && [
          {
            id: EVERYONE,
            label: t('data.everyone'),
            view: (
              <span className="flex items-center gap-2">
                <span className="grid size-6 place-items-center text-muted">
                  <Icon name="users" size={20} />
                </span>
                {t('data.everyone')}
              </span>
            ),
          },
          ...groups.map((group) => ({
            id: group.id,
            label: group.name,
            view: <SharedName entry={group} />,
          })),
          ...people,
        ]
      }
      selected={limited ? [...groupIds, ...userIds] : [EVERYONE]}
      onPick={(id) => {
        if (id === EVERYONE) void save({ groupIds: [], userIds: [] })
        else if (groups?.some((group) => group.id === id))
          void save({ groupIds: toggle(groupIds, id), userIds })
        else void save({ groupIds, userIds: toggle(userIds, id) })
      }}
    />
  )
}
