import { api, describeError } from '@simple/chat-core'
import type { PermissionGroup } from '@simple/contracts'
import { BotFace, Button, Checkbox, Dialog, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { ConfirmDialog } from '../settings/confirm-dialog'
import { PeoplePicker } from './people-picker'

const PERMISSIONS: PermissionGroup['permissions'] = [
  'channels.create',
  'data.build',
  'data.export',
  'chart.edit',
  'agents.use',
  'approvals.decide',
  'agents.manage',
  'users.manage',
]
const toggle = <T,>(list: T[], item: T, on: boolean) =>
  on ? [...list, item] : list.filter((other) => other !== item)

export function GroupDialog({
  group,
  onClose,
  onSaved,
}: {
  group: PermissionGroup | undefined
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const { t } = useLocale()
  const me = useMe()
  const allAgents = useChat((state) => state.agents)
  const limited = allAgents.filter(({ access }) => access === 'restricted')
  const [name, setName] = useState(group?.name ?? '')
  const [permissions, setPermissions] = useState(group?.permissions ?? [])
  const [agentIds, setAgentIds] = useState(group?.agentIds ?? [])
  const [memberIds, setMemberIds] = useState(group?.memberIds ?? [])
  const [deleting, setDeleting] = useState(false)
  const { busy, error, run } = useTask()

  const finish = async () => {
    await onSaved()
    onClose()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const body = { name: name.trim(), permissions, agentIds }
      const id = group ? group.id : (await api.createGroup(body)).id
      if (group) await api.updateGroup(id, body)
      const before = group?.memberIds ?? []
      const changed =
        memberIds.length !== before.length || memberIds.some((m) => !before.includes(m))
      if (!group?.isDefault && changed) await api.setGroupMembers(id, memberIds)
      await finish()
    })
  }
  if (group && deleting) {
    return (
      <ConfirmDialog
        title={`${t('groups.delete')}: ${group.name}`}
        body={t('groups.deleteBody')}
        action={t('groups.delete')}
        danger
        onConfirm={async () => {
          await api.deleteGroup(group.id)
          await finish()
        }}
        onClose={() => setDeleting(false)}
      />
    )
  }
  const title = group ? (group.isDefault ? t('groups.default') : group.name) : t('groups.new')
  return (
    <Dialog open onClose={onClose} title={title} closeLabel={t('common.close')}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        {!group?.isDefault && (
          <TextField
            label={t('groups.name')}
            placeholder={t('groups.nameExample')}
            value={name}
            onChange={setName}
            maxLength={60}
            required
          />
        )}
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">{t('groups.can')}</legend>
          {PERMISSIONS.map((item) => (
            <div key={item} className="py-1">
              <Checkbox
                checked={permissions.includes(item)}
                disabled={!me.permissions.includes(item)}
                onChange={(on) => setPermissions(toggle(permissions, item, on))}
                label={
                  <span>
                    <span className="block font-semibold">{t(`permission.${item}`)}</span>
                    <span className="block text-[13px] text-muted">
                      {t(`permission.${item}Hint`)}
                    </span>
                  </span>
                }
              />
            </div>
          ))}
        </fieldset>
        {limited.length > 0 && (
          <fieldset>
            <legend className="mb-1 text-sm font-semibold">{t('groups.bots')}</legend>
            <p className="text-[13px] text-muted">{t('groups.openBots')}</p>
            {limited.map(({ id, name: label, color, shape, avatar }) => (
              <Checkbox
                key={id}
                checked={agentIds.includes(id)}
                onChange={(on) => setAgentIds(toggle(agentIds, id, on))}
                label={
                  <>
                    <BotFace color={color} shape={shape} avatar={avatar} size={30} />
                    <span className="truncate">{label}</span>
                  </>
                }
              />
            ))}
          </fieldset>
        )}
        {!group?.isDefault && (
          <PeoplePicker label={t('groups.people')} value={memberIds} onChange={setMemberIds} />
        )}
        <FormError message={error ? describeError(t, error) : undefined} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={busy}>
            {t('common.save')}
          </Button>
          {group && !group.isDefault && (
            <Button variant="quiet" className="text-danger" onClick={() => setDeleting(true)}>
              {t('groups.delete')}
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  )
}
