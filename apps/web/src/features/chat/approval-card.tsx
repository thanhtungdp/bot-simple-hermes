import { api, describeError } from '@simple/chat-core'
import type { Approval, Run } from '@simple/contracts'
import type { MessageKey } from '@simple/i18n'
import { Button, TextField, toast } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { useTask } from '../../lib/use-task'

const CHOICES: Record<string, MessageKey> = {
  once: 'approval.once',
  session: 'approval.session',
  always: 'approval.always',
  deny: 'approval.deny',
}

/** Người giao việc trả lời câu hỏi. Lệnh rủi ro thì tùy bot, giống cách máy chủ kiểm tra. */
function useDecider({ agentId, requestedBy }: Run, { kind }: Approval) {
  const me = useMe()
  const byManagers = useChat(
    (state) => state.agents.find((agent) => agent.id === agentId)?.approver !== 'requester',
  )
  const manager = me.permissions.includes('approvals.decide')
  const rows = kind === 'rows'
  const waitsForManager = rows || (kind === 'approval' && byManagers)
  return {
    manager,
    waitsForManager,
    // Xin đọc thêm dòng thì người hỏi không tự duyệt cho mình.
    canDecide: rows
      ? manager && requestedBy !== me.id
      : manager || (requestedBy === me.id && !waitsForManager),
  }
}

/** Các nút trả lời, dùng chung cho khung chat và trang duyệt lệnh. */
export function DecisionButtons({ approval, manager }: { approval: Approval; manager: boolean }) {
  const { t } = useLocale()
  const engine = useEngine()
  const [answer, setAnswer] = useState('')
  const { busy, run } = useTask()

  const decide = (decision: string) =>
    run(async () => {
      try {
        engine.receiveRun(await api.decide(approval.id, decision))
      } catch (error) {
        toast(describeError(t, error))
      }
    })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (answer.trim()) void decide(answer.trim())
  }
  if (approval.choices.length === 0) {
    return (
      <form onSubmit={submit} className="flex flex-col gap-2">
        <TextField label={t('approval.answer')} value={answer} onChange={setAnswer} />
        <Button type="submit" loading={busy} disabled={!answer.trim()}>
          {t('chat.send')}
        </Button>
      </form>
    )
  }
  const isQuestion = approval.kind === 'question'
  // "Luôn duyệt" có hiệu lực với mọi người dùng bot, nên chỉ quản trị chọn được.
  const choices = approval.choices.filter((choice) => isQuestion || manager || choice !== 'always')
  return (
    <div className="flex flex-wrap gap-2">
      {choices.map((choice, index) => {
        const label = isQuestion ? undefined : CHOICES[choice]
        return (
          <Button
            key={choice}
            variant={index === 0 ? 'primary' : 'secondary'}
            disabled={busy}
            onClick={() => decide(choice)}
          >
            {label ? t(label) : choice}
          </Button>
        )
      })}
    </div>
  )
}

export function CommandText({ text }: { text: string }) {
  return (
    <pre className="max-h-40 overflow-auto rounded-xl bg-secondary p-3 font-mono text-[0.87em] whitespace-pre-wrap wrap-anywhere">
      {text}
    </pre>
  )
}

export function ApprovalCard({ run, approval }: { run: Run; approval: Approval }) {
  const { t } = useLocale()
  const { canDecide, manager, waitsForManager } = useDecider(run, approval)
  return (
    <div className="mt-2 flex flex-col gap-3 rounded-2xl border-2 border-accent bg-surface p-4 text-ink">
      <div>
        <p className="text-[0.87em] font-semibold text-accent">
          {t(approval.kind === 'question' ? 'approval.question' : 'approval.title')}
        </p>
        <p className="font-semibold">{approval.title}</p>
      </div>
      {approval.detail && <CommandText text={approval.detail} />}
      {canDecide ? (
        <DecisionButtons approval={approval} manager={manager} />
      ) : (
        <p className="text-sm text-muted">
          {t(waitsForManager ? 'approval.waitManager' : 'approval.waitRequester')}
        </p>
      )}
    </div>
  )
}
