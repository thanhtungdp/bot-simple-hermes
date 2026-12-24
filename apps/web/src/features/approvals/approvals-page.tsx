import type { PendingApproval } from '@simple/contracts'
import { shortTime } from '@simple/i18n'
import { BotFace, Icon } from '@simple/ui-web'
import { Navigate } from 'react-router'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { CommandText, DecisionButtons } from '../chat/approval-card'

function ApprovalItem({ approval }: { approval: PendingApproval }) {
  const { t, locale } = useLocale()
  const { agent, requestedBy, task, createdAt } = approval
  return (
    <li className="flex flex-col gap-3 rounded-[28px] bg-surface p-5">
      <div className="flex items-center gap-3">
        <BotFace color={agent.color} shape={agent.shape} mood="ask" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{agent.name}</p>
          <p className="truncate text-sm text-muted">
            {t('approvals.for', { name: requestedBy, task })}
          </p>
        </div>
        <time dateTime={createdAt} className="self-start text-[12px] text-muted">
          {shortTime(createdAt, locale)}
        </time>
      </div>
      <p className="font-semibold">{approval.title}</p>
      {approval.detail && <CommandText text={approval.detail} />}
      <DecisionButtons approval={approval} manager />
    </li>
  )
}

/** Mọi lệnh đang chờ quản trị, gom về một chỗ dù nằm ở cuộc trò chuyện nào. */
export function ApprovalsPage() {
  const { t } = useLocale()
  const items = useChat((state) => state.approvals)
  if (!useMe().permissions.includes('approvals.decide')) return <Navigate to="/" replace />
  return (
    <main className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-wall p-4 sm:p-6">
      <div className="mx-auto max-w-160">
        <h1 className="px-2 pb-4 text-2xl font-bold">{t('approvals.title')}</h1>
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center text-muted">
            <Icon name="shield" size={40} />
            <p>{t('approvals.empty')}</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-4">
            {items.map((approval) => (
              <ApprovalItem key={approval.id} approval={approval} />
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}
