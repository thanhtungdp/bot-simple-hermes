import type { PendingApproval, PendingReview } from '@simple/contracts'
import { previewOf, shortTime } from '@simple/i18n'
import { BotFace, Icon } from '@simple/ui-web'
import { Navigate } from 'react-router'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { CommandText, DecisionButtons } from '../chat/approval-card'
import { ReviewButtons } from '../chat/review-bar'
import { FileSummary } from '../files/file-tiles'
import { FileViewer } from '../files/file-viewer'
import { useOpenFile } from '../files/use-open-file'

function ApprovalItem({ approval }: { approval: PendingApproval }) {
  const { t, locale } = useLocale()
  const { agent, requestedBy, task, createdAt } = approval
  return (
    <li className="flex flex-col gap-3 rounded-[28px] bg-card p-5">
      <div className="flex items-center gap-3">
        <BotFace color={agent.color} shape={agent.shape} avatar={agent.avatar} mood="ask" />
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

function ReviewItem({ review }: { review: PendingReview }) {
  const { t, locale } = useLocale()
  const { agent, message, requestedBy } = review
  const open = useOpenFile()
  return (
    <li className="flex flex-col gap-3 rounded-[28px] bg-card p-5">
      <div className="flex items-center gap-3">
        <BotFace color={agent.color} shape={agent.shape} avatar={agent.avatar} mood="ask" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{agent.name}</p>
          <p className="truncate text-sm text-muted">
            {t('review.for', { name: requestedBy, task: previewOf(message, t) })}
          </p>
        </div>
        <time dateTime={message.createdAt} className="self-start text-[12px] text-muted">
          {shortTime(message.createdAt, locale)}
        </time>
      </div>
      <div>
        {message.files.map((file) => (
          <button
            key={file.id}
            type="button"
            onClick={() => open(file.id)}
            className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-row px-4 text-left not-last:mb-2 hover:bg-hover"
          >
            <FileSummary file={file} />
          </button>
        ))}
      </div>
      <ReviewButtons message={message} />
    </li>
  )
}

/** Mọi lệnh đang chờ quản trị, gom về một chỗ dù nằm ở cuộc trò chuyện nào. */
export function ApprovalsPage() {
  const { t } = useLocale()
  const items = useChat((state) => state.approvals)
  const reviews = useChat((state) => state.reviews)
  if (!useMe().permissions.includes('approvals.decide')) return <Navigate to="/" replace />
  return (
    <main className="min-h-0 min-w-0 flex-1 overflow-y-auto wall p-4 sm:p-6">
      <div className="mx-auto max-w-160">
        <h1 className="px-2 pb-4 text-2xl font-bold">{t('approvals.title')}</h1>
        {items.length + reviews.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center text-muted">
            <Icon name="shield" size={40} />
            <p>{t('approvals.empty')}</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-4">
            {items.map((approval) => (
              <ApprovalItem key={approval.id} approval={approval} />
            ))}
            {reviews.map((review) => (
              <ReviewItem key={review.message.id} review={review} />
            ))}
          </ul>
        )}
      </div>
      <FileViewer conversationId="" />
    </main>
  )
}
