import type { Access, PermissionGroup } from '@simple/contracts'
import { Button } from '@simple/ui-web'
import { useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { usePreview } from '../../app/preview'
import { Card } from '../settings/card'
import { GroupDialog } from './group-dialog'

/** Danh sách nhóm quyền. Nhóm mặc định đứng đầu và áp dụng cho mọi người. */
export function GroupsCard({
  groups,
  onChanged,
}: {
  groups: PermissionGroup[]
  onChanged: () => Promise<void>
}) {
  const { t } = useLocale()
  const agents = useChat((state) => state.agents)
  const { start } = usePreview()
  const [open, setOpen] = useState<PermissionGroup | 'new'>()
  const nameOf = (group: PermissionGroup) => (group.isDefault ? t('groups.default') : group.name)

  /** Người chỉ ở nhóm này vẫn có thêm quyền của nhóm mặc định. */
  const accessOf = (group: PermissionGroup): Access => {
    const both = groups.filter(({ id, isDefault }) => isDefault || id === group.id)
    const granted = both.flatMap(({ permissions }) => permissions)
    const extra = both.flatMap(({ agentIds }) => agentIds)
    const all = granted.includes('agents.manage')
    return {
      permissions: ['chat.read', 'chat.write', 'data.read', 'data.write', ...new Set(granted)],
      agentIds: granted.includes('agents.use')
        ? agents
            .filter(({ id, access }) => all || access === 'everyone' || extra.includes(id))
            .map(({ id }) => id)
        : [],
    }
  }
  return (
    <Card
      title={t('groups.title')}
      action={
        <Button icon="plus" variant="secondary" onClick={() => setOpen('new')}>
          {t('groups.create')}
        </Button>
      }
    >
      <p className="mb-4 text-sm text-muted">{t('groups.lead')}</p>
      <ul className="flex flex-col gap-2">
        {groups.map((group) => (
          <li
            key={group.id}
            className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-row px-4 py-3"
          >
            <span className="min-w-0 flex-1 basis-52">
              <span className="font-semibold">{nameOf(group)}</span>
              <span className="block text-sm">
                {group.permissions.map((name) => t(`permission.${name}`)).join(', ') ||
                  t('groups.basic')}
              </span>
              <span className="block text-sm text-muted">
                {group.isDefault
                  ? t('groups.defaultHint')
                  : t('groups.members', { count: group.memberIds.length })}
              </span>
            </span>
            <Button
              variant="quiet"
              onClick={() => start({ name: nameOf(group), ...accessOf(group) })}
            >
              {t('groups.preview')}
            </Button>
            <Button variant="secondary" onClick={() => setOpen(group)}>
              {t('common.edit')}
            </Button>
          </li>
        ))}
      </ul>
      {open && (
        <GroupDialog
          group={open === 'new' ? undefined : open}
          onClose={() => setOpen(undefined)}
          onSaved={onChanged}
        />
      )}
    </Card>
  )
}
