import type { BotMood } from '@simple/brand'
import { BotFace, cx, IconButton } from '@simple/ui-web'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useLocale } from '../../app/locale'
import { describeError } from '../../lib/describe-error'
import { useColumns } from '../../lib/use-media'
import { BotProblem, type CallPhase } from './call-line'
import { useCall, useCalls } from './call-provider'
import type { CallState } from './call-store'

const MOODS: Record<CallPhase, BotMood> = {
  connecting: 'sleep',
  listening: 'idle',
  hearing: 'idle',
  thinking: 'working',
  approval: 'ask',
  speaking: 'typing',
}

function Timer({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.floor((now - since) / 1000))
  const pad = (value: number) => String(value).padStart(2, '0')
  return (
    <time className="tabular-nums">
      {pad(Math.floor(seconds / 60))}:{pad(seconds % 60)}
    </time>
  )
}

function Status({ call }: { call: CallState }) {
  const { t } = useLocale()
  const { phase, muted, since } = call
  const quiet = muted && (phase === 'listening' || phase === 'hearing')
  return (
    <span className="flex shrink-0 items-center gap-2 text-[14px] whitespace-nowrap text-muted">
      <span role="status">{t(quiet ? 'call.muted' : `call.${phase}`)}</span>
      {since !== null && <Timer since={since} />}
    </span>
  )
}

/** Vòng sáng quanh mặt bot lớn theo tiếng người nói. Vẽ thẳng vào thẻ để không dựng lại cả màn hình. */
function Pulse({ children }: { children: ReactNode }) {
  const calls = useCalls()
  const ring = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let frame = 0
    let shown = 0
    const draw = () => {
      shown += (calls.level() - shown) * 0.25
      if (ring.current) ring.current.style.transform = `scale(${1 + shown * 0.45})`
      frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [calls])
  return (
    <span className="relative grid size-38 place-items-center">
      <span ref={ring} className="absolute inset-0 rounded-full bg-accent/15" />
      <span className="absolute inset-3 rounded-full bg-accent/15" />
      <span className="relative">{children}</span>
    </span>
  )
}

function HangUp() {
  const { t } = useLocale()
  return (
    <button
      type="button"
      onClick={useCalls().end}
      aria-label={t('call.end')}
      title={t('call.end')}
      className="grid size-14 shrink-0 place-items-center rounded-full bg-danger text-on-signal hover:brightness-95"
    >
      <HangUpIcon />
    </button>
  )
}

const HangUpIcon = () => (
  <svg viewBox="0 0 24 24" width={26} height={26} fill="currentColor" aria-hidden="true">
    <path d="M12 8.500c-3.600 0-6.800 1-9.300 2.900-.8.600-1 1.700-.5 2.600l1.300 2.200c.4.700 1.300 1 2.100.7l2.900-1.200c.7-.3 1.100-1 1-1.700l-.2-1.500a11 11 0 0 1 5.400 0l-.2 1.500c-.1.700.3 1.400 1 1.700l2.900 1.200c.8.300 1.700 0 2.100-.7l1.300-2.200c.5-.9.3-2-.5-2.600-2.500-1.900-5.700-2.900-9.300-2.900Z" />
  </svg>
)

function useStayAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    let left = false
    navigator.wakeLock?.request('screen').then(
      (next) => {
        lock = next
        if (left) void next.release()
      },
      () => {},
    )
    return () => {
      left = true
      void lock?.release()
    }
  }, [])
}

function OpenCall({ call }: { call: CallState }) {
  const { t } = useLocale()
  const calls = useCalls()
  const phone = useColumns() === 1
  const { conversation, phase, heard, said, problem, muted } = call
  const { agent, title } = conversation
  return (
    <section
      aria-label={t('call.with', { name: title })}
      className={cx(
        'fixed z-40 flex animate-pop flex-col items-center bg-surface',
        phone
          ? 'inset-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]'
          : 'right-5 bottom-5 max-h-[calc(100dvh-40px)] w-88 rounded-[28px] border border-line shadow-pop',
      )}
    >
      <div className="flex w-full justify-end p-2">
        <IconButton
          icon="chevronDown"
          label={t('call.shrink')}
          onClick={() => calls.resize(true)}
        />
      </div>
      <div
        className={cx(
          'flex min-h-0 w-full flex-1 flex-col items-center gap-4 px-6',
          phone && 'justify-center',
        )}
      >
        <Pulse>
          {agent && (
            <BotFace color={agent.color} shape={agent.shape} mood={MOODS[phase]} size={92} />
          )}
        </Pulse>
        <div className="flex flex-col items-center">
          <h2 className="text-xl font-bold">{title}</h2>
          <Status call={call} />
        </div>
        <div
          aria-live="polite"
          className="flex min-h-28 w-full flex-col justify-end gap-2 overflow-y-auto text-center"
        >
          {heard && <p className="line-clamp-3 text-[14px] text-muted">{heard}</p>}
          {said && <p className="line-clamp-5 text-[17px] font-semibold">{said}</p>}
          {!heard && !said && phase === 'listening' && (
            <p className="text-[14px] text-muted">{t('call.hint')}</p>
          )}
          {phase === 'approval' && <p className="text-[14px]">{t('call.approvalHint')}</p>}
          {Boolean(problem) && (
            <p role="alert" className="text-[14px] text-danger">
              {problem instanceof BotProblem && problem.message
                ? problem.message
                : describeError(t, problem)}
            </p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-6 px-6 pt-5 pb-7">
        <IconButton
          icon={muted ? 'micOff' : 'mic'}
          label={t(muted ? 'call.unmute' : 'call.mute')}
          aria-pressed={muted}
          disabled={phase === 'connecting'}
          filled={muted}
          className="size-14 bg-secondary aria-pressed:bg-accent"
          onClick={() => calls.mute(!muted)}
        />
        <HangUp />
      </div>
    </section>
  )
}

/** Cuộc gọi đang mở. Đặt ngoài các trang nên chuyển trang không làm ngắt. */
export function CallPanel() {
  const call = useCall((state) => state)
  return call && <ActiveCall call={call} />
}

function ActiveCall({ call }: { call: CallState }) {
  useStayAwake()
  const { t } = useLocale()
  const calls = useCalls()
  if (!call.small) return <OpenCall call={call} />
  const { agent, title } = call.conversation
  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-line bg-secondary px-3 py-1 pt-[max(4px,env(safe-area-inset-top))]">
      <button
        type="button"
        onClick={() => calls.resize(false)}
        aria-label={t('call.grow')}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left"
      >
        {agent && (
          <BotFace color={agent.color} shape={agent.shape} mood={MOODS[call.phase]} size={34} />
        )}
        <span className="min-w-0 truncate font-bold">{title}</span>
        <Status call={call} />
      </button>
      <IconButton
        icon={call.muted ? 'micOff' : 'mic'}
        label={t(call.muted ? 'call.unmute' : 'call.mute')}
        aria-pressed={call.muted}
        onClick={() => calls.mute(!call.muted)}
      />
      <button
        type="button"
        onClick={calls.end}
        className="min-h-9 rounded-full bg-danger px-4 text-[14px] font-semibold text-on-signal"
      >
        {t('call.end')}
      </button>
    </div>
  )
}
