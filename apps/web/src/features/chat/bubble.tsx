import type { BotMood } from '@simple/brand'
import type { AgentLook } from '@simple/contracts'
import { Avatar, BotFace, cx } from '@simple/ui-web'
import type { ReactNode } from 'react'

/** Hàng của phía bên kia: hình đại diện chỉ hiện ở tin đầu của một cụm. */
export function TheirRow(props: {
  agent: AgentLook | null
  name: string
  mood?: BotMood
  showFace: boolean
  /** Kênh nhóm cần thấy tên người gửi. */
  showName?: boolean
  footer?: ReactNode
  children: ReactNode
}) {
  const { agent, name, mood } = props
  return (
    <div className="flex items-start gap-2">
      <div className="w-9 shrink-0" aria-hidden="true">
        {props.showFace &&
          (agent ? (
            <BotFace color={agent.color} shape={agent.shape} mood={mood} size={36} />
          ) : (
            <Avatar name={name} size={36} />
          ))}
      </div>
      <div className="flex min-w-0 max-w-[88%] flex-col items-start">
        <div className="max-w-full rounded-bubble rounded-tl-md bg-bubble-them px-3.5 py-2.5 wrap-anywhere">
          {props.showName && props.showFace ? (
            <p className="text-[13px] font-semibold text-accent">{name}</p>
          ) : (
            <span className="sr-only">{name}: </span>
          )}
          {props.children}
        </div>
        {props.footer}
      </div>
    </div>
  )
}

export function MyRow({
  faded,
  footer,
  children,
}: {
  faded?: boolean
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex flex-col items-end">
      <div
        className={cx(
          'max-w-[88%] rounded-bubble rounded-tr-md bg-bubble-me px-3.5 py-2.5 whitespace-pre-wrap text-bubble-me-ink wrap-anywhere',
          faded && 'opacity-70',
        )}
      >
        {children}
      </div>
      {footer}
    </div>
  )
}
