import type { RunStep } from '@simple/contracts'
import { Icon, Spinner } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'

const LABELS = {
  running: 'run.stepRunning',
  done: 'run.stepDone',
  failed: 'run.stepFailed',
} as const

function StepIcon({ status }: { status: RunStep['status'] }) {
  if (status === 'running') return <Spinner size={16} />
  return <Icon name={status === 'done' ? 'check' : 'alert'} size={16} />
}

/** Các bước bot đã làm. Luôn gập sẵn, kể cả lúc đang làm: ai cần xem thì bấm mở. */
export function RunSteps({ steps }: { steps: RunStep[] }) {
  const { t } = useLocale()
  const [open, setOpen] = useState(false)
  if (steps.length === 0) return null
  return (
    <div className="text-[0.93em]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-8 items-center gap-1 font-semibold text-accent"
      >
        {t('run.steps', { count: steps.length })}
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={16} />
      </button>
      {open && (
        <ol className="flex flex-col gap-1.5 pb-1">
          {steps.map((step) => (
            <li key={step.id} className="flex gap-2">
              <span
                className={step.status === 'failed' ? 'mt-0.5 text-danger' : 'mt-0.5 text-accent'}
              >
                <StepIcon status={step.status} />
              </span>
              <span className="min-w-0">
                {step.label}
                <span className="sr-only">, {t(LABELS[step.status])}</span>
                {step.detail && (
                  <span className="block font-mono text-[0.86em] wrap-anywhere text-muted">
                    {step.detail}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
