import { dataApi } from '@simple/chat-core'
import type { BaseSharing, Sensitivity, Table } from '@simple/contracts'
import { Switch } from '@simple/ui-web'
import { useChat } from '../../../app/chat-provider'
import { useLocale } from '../../../app/locale'
import { useMe } from '../../../app/session'
import { DataToolsLine } from '../../settings/data-tools'
import { PersonChip } from '../person-chip'
import { LevelPick } from './group-scope'

type Bot = BaseSharing['agents'][number]
const isSecret = ({ sensitivity }: { sensitivity: Sensitivity }) => sensitivity === 'secret'

/** Bot nào đọc và ghi được bộ dữ liệu này. */
export function ShareBots(props: {
  baseId: string
  sharing: BaseSharing
  tables: readonly Table[] | undefined
  onSave: (task: Promise<BaseSharing>) => void
}) {
  const { t } = useLocale()
  const known = useChat((state) => state.agents)
  const managesBots = useMe().permissions.includes('agents.manage')
  const { baseId, sharing, tables, onSave } = props
  const { agents } = sharing
  const hasSecret = tables?.some((table) => isSecret(table) || table.fields.some(isSecret))
  if (agents.length === 0) return null
  const change = (id: string, part: Partial<Bot>) => {
    const next = agents
      .map((bot) => (bot.id === id ? { ...bot, ...part } : bot))
      .flatMap(({ id, level, secret }) => (level ? [{ id, level, secret }] : []))
    onSave(dataApi.setBaseAccess(baseId, { agents: next }))
  }
  return (
    <section>
      <h3 className="font-semibold">{t('data.whoBots')}</h3>
      <p className="mb-1 text-[13px] text-muted">{t('data.whoBotsHint')}</p>
      {agents.map(({ id, name, level, secret }) => (
        <div key={id}>
          <div className="flex min-h-12 items-center gap-3">
            <span className="min-w-0 flex-1 truncate">
              {known.some((bot) => bot.id === id) ? <PersonChip id={id} /> : name}
            </span>
            <LevelPick
              name={name}
              options={['none', 'read', 'edit']}
              value={level ?? 'none'}
              onChange={(next) => change(id, { level: next === 'none' ? null : next })}
            />
          </div>
          {level && (secret || hasSecret) && (
            <Switch
              label={t('data.label.botShort')}
              checked={secret}
              onChange={(next) => change(id, { secret: next })}
            />
          )}
          {level && managesBots && <DataToolsLine agentId={id} />}
        </div>
      ))}
    </section>
  )
}
