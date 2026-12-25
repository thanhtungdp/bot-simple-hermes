import type { Account, PermissionGroup } from '@simple/contracts'
import { BotFace, Button, Checkbox } from '@simple/ui-web'
import { useNavigate } from 'react-router'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { type Reach, reachOf } from './reach'

/** Người này nhắn riêng được với bot nào. Bot mở cho mọi người hoặc có nhờ nhóm thì chỉ để xem. */
export function AccountBots({
  account,
  groups,
  busy,
  onChange,
}: {
  account: Account
  groups: PermissionGroup[]
  busy: boolean
  onChange: (agentId: string, allowed: boolean) => void
}) {
  const { t } = useLocale()
  const navigate = useNavigate()
  const manages = useMe().permissions.includes('agents.manage')
  const agents = useChat((state) => state.agents)
  const { allowed, bots } = reachOf(account, groups, agents)
  if (!allowed) return <p className="text-muted">{t('reach.blocked')}</p>
  if (bots.length === 0) return <p className="text-muted">{t('reach.none')}</p>
  const why = ({ via, group }: Reach) => {
    if (via === 'group') return t('reach.group', { name: group ?? '' })
    return via === 'manages' || via === 'everyone' ? t(`reach.${via}`) : undefined
  }
  const open = bots.some(({ via }) => via === 'everyone')
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{t('reach.lead')}</p>
      <ul className="flex flex-col gap-1">
        {bots.map((reach) => {
          const { agent, via } = reach
          const fixed = via !== null && via !== 'person'
          return (
            <li key={agent.id} className="py-1">
              <Checkbox
                checked={via !== null}
                disabled={busy || fixed || !account.manageable}
                onChange={(on) => onChange(agent.id, on)}
                label={
                  <>
                    <BotFace
                      color={agent.color}
                      shape={agent.shape}
                      avatar={agent.avatar}
                      size={34}
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{agent.name}</span>
                      {fixed && <span className="block text-[13px] text-muted">{why(reach)}</span>}
                    </span>
                  </>
                }
              />
            </li>
          )
        })}
      </ul>
      {open && manages && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-row px-4 py-3">
          <p className="min-w-52 flex-1 text-[13px] text-muted">{t('reach.limit')}</p>
          <Button variant="secondary" onClick={() => void navigate('/settings/agents')}>
            {t('reach.openBots')}
          </Button>
        </div>
      )}
    </div>
  )
}
