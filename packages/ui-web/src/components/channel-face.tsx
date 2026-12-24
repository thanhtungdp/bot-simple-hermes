import { CHANNEL_INK, channelBackground } from '@simple/brand'
import { initialsOf } from './avatar'
import { Icon } from './icon'

/** Hình đại diện của kênh nhóm: một emoji, chữ cái đầu của tên, hoặc hình nhiều người. */
export function ChannelFace({
  name,
  look,
  size = 44,
}: {
  name: string
  look: { icon: string; color: string } | null
  size?: number
}) {
  const icon = look?.icon ?? 'users'
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-[32%] bg-secondary leading-none font-bold text-accent"
      style={{
        width: size,
        height: size,
        ...(look && { background: channelBackground(look.color), color: CHANNEL_INK }),
      }}
    >
      {icon === 'users' && <Icon name="users" size={size * 0.5} />}
      {icon === 'letters' && <span style={{ fontSize: size * 0.38 }}>{initialsOf(name)}</span>}
      {icon !== 'users' && icon !== 'letters' && (
        <span style={{ fontSize: size * 0.52 }}>{icon}</span>
      )}
    </span>
  )
}
