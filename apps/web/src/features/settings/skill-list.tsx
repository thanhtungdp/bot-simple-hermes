import type { AgentSkill } from '@simple/contracts'
import { searchKey } from '@simple/i18n'
import { Spinner, Switch, TextField, toast } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'

const MANY = 8

/** Bật tắt skill của bot. Đổi ngay trên Hermes, không chờ nút Lưu. */
export function SkillList({ agentId }: { agentId: string }) {
  const { t } = useLocale()
  const [skills, setSkills] = useState<AgentSkill[]>()
  const [error, setError] = useState<unknown>()
  const [query, setQuery] = useState('')
  useEffect(() => {
    api.skills(agentId).then(({ items }) => setSkills(items), setError)
  }, [agentId])

  const mark = (name: string, enabled: boolean) =>
    setSkills((now) => now?.map((item) => (item.name === name ? { ...item, enabled } : item)))
  const change = async (name: string, enabled: boolean) => {
    mark(name, enabled)
    try {
      await api.setSkill(agentId, name, enabled)
    } catch (failure) {
      mark(name, !enabled)
      toast(describeError(t, failure))
    }
  }
  if (error) return <p className="text-sm text-muted">{describeError(t, error)}</p>
  if (!skills) return <Spinner />
  const key = searchKey(query.trim())
  const shown = skills.filter((skill) =>
    searchKey(`${skill.name} ${skill.description}`).includes(key),
  )
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-muted">{t('bots.skillsHint')}</p>
      {skills.length > MANY && (
        <TextField label={t('bots.skillsFind')} type="search" value={query} onChange={setQuery} />
      )}
      {shown.length === 0 && <p className="text-muted">{t('bots.skillsNone')}</p>}
      <div className="max-h-72 overflow-y-auto rounded-2xl bg-row px-4 empty:hidden">
        {shown.map(({ name, description, enabled }) => (
          <div key={name} className="border-line py-1.5 not-last:border-b">
            <Switch
              checked={enabled}
              onChange={(on) => change(name, on)}
              label={
                <span className="min-w-0">
                  <span className="block font-semibold wrap-anywhere">{name}</span>
                  <span className="line-clamp-2 text-[13px] text-muted">{description}</span>
                </span>
              }
            />
          </div>
        ))}
      </div>
    </div>
  )
}
