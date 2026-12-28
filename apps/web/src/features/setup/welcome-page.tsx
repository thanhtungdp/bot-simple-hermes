import { api } from '@simple/chat-core'
import type { MessageKey } from '@simple/i18n'
import { Button, Spinner } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { MachineDialog } from '../settings/machine-dialog'
import { MailCard } from '../settings/mail-card'
import { OrganizationCard } from '../settings/organization-card'
import { ServerForm } from '../settings/server-form'

function AgentStep({ onDone }: { onDone: () => void }) {
  const { t } = useLocale()
  const [connected, setConnected] = useState<boolean>()
  const [adding, setAdding] = useState(false)
  const load = async () => {
    const { items } = await api.servers().catch(() => ({ items: [] }))
    setConnected(items.length > 0)
  }
  // Chỉ hỏi một lần khi mở bước này
  useEffect(() => void load(), [])
  if (connected === undefined) return <Spinner />
  return (
    <section className="rounded-[28px] bg-card p-5 sm:p-6">
      {connected ? (
        <p>{t('welcome.agentDone')}</p>
      ) : (
        <div className="flex flex-col gap-6">
          <Button icon="screen" onClick={() => setAdding(true)}>
            {t('machines.add')}
          </Button>
          <ServerForm onDone={async () => onDone()} />
        </div>
      )}
      {adding && (
        <MachineDialog onClose={() => setAdding(false)} onConnected={async () => onDone()} />
      )}
    </section>
  )
}

const STEPS: { title: MessageKey; lead: MessageKey }[] = [
  { title: 'welcome.organization', lead: 'welcome.organizationLead' },
  { title: 'welcome.agent', lead: 'welcome.agentLead' },
  { title: 'mail.title', lead: 'mail.hint' },
  { title: 'welcome.done', lead: 'welcome.doneLead' },
]
const LAST = STEPS.length - 1

/** Các bước ngay sau khi tạo tài khoản chủ sở hữu. Bước nào cũng bỏ qua được và làm lại trong Cài đặt. */
export default function WelcomePage() {
  const { t } = useLocale()
  const { permissions } = useMe()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  if (!permissions.includes('system.manage')) return <Navigate to="/" replace />

  const next = () => setStep((current) => Math.min(current + 1, LAST))
  return (
    <main className="flex h-full w-full flex-col overflow-y-auto wall px-4 py-8">
      <div className="m-auto flex w-full max-w-140 flex-col gap-5">
        <div>
          {step < LAST && (
            <p className="text-sm text-muted">
              {t('welcome.step', { step: step + 1, total: LAST })}
            </p>
          )}
          <h1 className="text-2xl font-bold">{t(STEPS[step]?.title ?? 'welcome.done')}</h1>
          <p className="mt-1 text-muted">{t(STEPS[step]?.lead ?? 'welcome.doneLead')}</p>
        </div>
        {step === 0 && <OrganizationCard />}
        {step === 1 && <AgentStep onDone={next} />}
        {step === 2 && <MailCard onSaved={next} />}
        {step < LAST ? (
          <div className="flex flex-wrap justify-between gap-2">
            <Button variant="quiet" disabled={step === 0} onClick={() => setStep(step - 1)}>
              {t('common.back')}
            </Button>
            <Button variant="secondary" onClick={next}>
              {t(step === 0 ? 'welcome.next' : 'welcome.later')}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <Button onClick={() => navigate('/settings/agents', { replace: true })}>
              {t('welcome.createBot')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => navigate('/settings/people', { replace: true })}
            >
              {t('welcome.invite')}
            </Button>
            <Button variant="quiet" onClick={() => navigate('/', { replace: true })}>
              {t('welcome.open')}
            </Button>
          </div>
        )}
      </div>
    </main>
  )
}
