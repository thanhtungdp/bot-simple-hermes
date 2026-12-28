import type { BotMood } from '@simple/brand'
import type { AgentLook } from '@simple/contracts'
import { BotFace, cx } from '@simple/ui-web'
import type { ReactNode } from 'react'
import { PersonFace } from '../people/person-face'
import { usePane } from '../work/pane-context'

interface TheirRowProps {
  agent: AgentLook | null
  name: string
  /** Mã người gửi, để lấy ảnh đại diện. */
  senderId?: string | null
  mood?: BotMood
  showFace: boolean
  /** Kênh nhóm cần thấy tên người gửi. */
  showName?: boolean
  footer?: ReactNode
  /** Nút nhỏ cạnh tin nhắn. */
  action?: ReactNode
  /** Nút nằm đè lên góc dưới của tin. */
  corner?: ReactNode
  children: ReactNode
}

/** Chế độ làm việc: câu trả lời trải hết bề ngang như một trang giấy, không có bong bóng. */
function WideRow(props: TheirRowProps) {
  const { agent, name, mood, showFace } = props
  return (
    <div className="relative">
      {showFace && (
        <div className="flex items-center gap-2 pb-1 select-none">
          {agent ? (
            <BotFace
              color={agent.color}
              shape={agent.shape}
              avatar={agent.avatar}
              mood={mood}
              size={26}
            />
          ) : (
            <PersonFace id={props.senderId ?? null} name={name} size={26} />
          )}
          <span className="truncate text-sm font-semibold">{name}</span>
        </div>
      )}
      <div data-bubble className="reading relative flow-root min-w-0 wrap-anywhere">
        {!showFace && <span className="sr-only">{name}: </span>}
        {props.children}
        {/* Đứng trước giờ gửi, không đè lên nó. */}
        <span className="absolute right-12 bottom-3.5 size-0">{props.corner}</span>
      </div>
      {props.footer}
      <div className="absolute top-0 right-0 z-10">{props.action}</div>
    </div>
  )
}

/** Hàng của phía bên kia: hình đại diện chỉ hiện ở tin đầu của một cụm. */
export function TheirRow(props: TheirRowProps) {
  const { agent, name, mood } = props
  const { wide } = usePane()
  if (wide) return <WideRow {...props} />
  return (
    <div className="flex items-start gap-2">
      <div className="w-9 shrink-0" aria-hidden="true">
        {props.showFace &&
          (agent ? (
            <BotFace
              color={agent.color}
              shape={agent.shape}
              avatar={agent.avatar}
              mood={mood}
              size={36}
            />
          ) : (
            <PersonFace id={props.senderId ?? null} name={name} size={36} />
          ))}
      </div>
      <div className="flex min-w-0 max-w-[88%] flex-col items-start">
        <div className="flex max-w-full items-center">
          <div
            data-bubble
            className="reading relative min-w-0 rounded-bubble rounded-tl-md border border-bubble-edge bg-bubble-them px-3.5 py-2.5 wrap-anywhere"
          >
            {props.showName && props.showFace ? (
              <p className="text-[0.87em] font-semibold text-accent select-none">{name}</p>
            ) : (
              <span className="sr-only">{name}: </span>
            )}
            {props.children}
            {props.corner}
          </div>
          {props.action}
        </div>
        {props.footer}
      </div>
    </div>
  )
}

export function MyRow({
  faded,
  footer,
  action,
  corner,
  children,
}: {
  faded?: boolean
  footer?: ReactNode
  action?: ReactNode
  corner?: ReactNode
  children: ReactNode
}) {
  const { wide } = usePane()
  return (
    <div className="flex flex-col items-end">
      <div className="flex max-w-[92%] items-center">
        {action}
        <div
          data-bubble
          className={cx(
            wide ? 'bg-secondary' : 'rounded-tr-md border border-bubble-edge bubble-me',
            'reading relative min-w-0 rounded-bubble px-3.5 py-2.5 whitespace-pre-wrap wrap-anywhere',
            faded && 'opacity-70',
          )}
        >
          {children}
          {corner}
        </div>
      </div>
      {footer}
    </div>
  )
}
