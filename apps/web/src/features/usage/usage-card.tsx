import { describeError } from '@simple/chat-core'
import type { Agent, BotUsage } from '@simple/contracts'
import { BotFace, Dialog, Spinner } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { Card } from '../settings/card'
import { BotUsageView } from './bot-usage'
import { ShareList } from './share-list'
import { usageApi } from './usage-api'
import { START, UsageFilters } from './usage-filters'

/** So các bot với nhau. Bấm vào một bot để xem theo ngày, theo người và theo mô hình. */
export function UsageCard({ agents }: { agents: Agent[] }) {
  const { t } = useLocale()
  const [filters, setFilters] = useState(START)
  const [items, setItems] = useState<BotUsage[]>()
  const [error, setError] = useState<unknown>()
  const [open, setOpen] = useState<Agent>()
  const { days } = filters
  useEffect(() => {
    let current = true
    setError(undefined)
    usageApi.bots(days).then(
      (result) => current && setItems(result.items),
      (failure) => current && setError(failure),
    )
    return () => {
      current = false
    }
  }, [days])
  const shares = items?.flatMap((item) => {
    const agent = agents.find(({ id }) => id === item.agentId)
    if (!agent) return []
    const { id: key, name, color, shape, avatar } = agent
    const face = <BotFace color={color} shape={shape} avatar={avatar} mood="idle" />
    return [{ ...item, key, name, face, onOpen: () => setOpen(agent) }]
  })
  return (
    <Card title={t('usage.title')} action={<UsageFilters value={filters} onChange={setFilters} />}>
      {error !== undefined && <p className="text-danger">{describeError(t, error)}</p>}
      {!shares && error === undefined && <Spinner />}
      {shares?.length === 0 && <p className="text-muted">{t('usage.empty')}</p>}
      {shares && <ShareList items={shares} measure={filters.measure} />}
      {open && (
        <Dialog
          open
          onClose={() => setOpen(undefined)}
          title={open.name}
          closeLabel={t('common.close')}
        >
          <BotUsageView agentId={open.id} start={filters} />
        </Dialog>
      )}
    </Card>
  )
}
