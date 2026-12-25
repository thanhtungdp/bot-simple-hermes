import type { BotMood } from '@simple/brand'
import type { AgentLook } from '@simple/contracts'
import { BotFace, cx } from '@simple/ui-web'
import type { ReactNode } from 'react'
import { PersonFace } from '../people/person-face'

/** Hàng của phía bên kia: hình đại diện chỉ hiện ở tin đầu của một cụm. */
export function TheirRow(props: {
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
}) {
  const { agent, name, mood } = props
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
  return (
    <div className="flex flex-col items-end">
      <div className="flex max-w-[92%] items-center">
        {action}
        <div
          data-bubble
          className={cx(
            'reading relative min-w-0 rounded-bubble rounded-tr-md border border-bubble-edge bubble-me px-3.5 py-2.5 whitespace-pre-wrap wrap-anywhere',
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
