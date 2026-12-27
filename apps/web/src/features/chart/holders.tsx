import type { Holder } from '@simple/chat-core'
import { Avatar, avatarSrc, BotFace, cx, Icon } from '@simple/ui-web'

export function HolderFace({ holder, size = 38 }: { holder: Holder | undefined; size?: number }) {
  if (holder?.kind === 'person') {
    const { name, avatar } = holder
    return <Avatar name={name} size={size} image={avatar ? avatarSrc(avatar) : undefined} />
  }
  if (holder?.look) {
    return <BotFace {...holder.look} avatar={holder.avatar ?? null} size={size} />
  }
  return (
    <span
      style={{ width: size, height: size }}
      className={cx(
        'grid shrink-0 place-items-center rounded-full text-muted',
        !holder && 'border-[1.5px] border-dashed border-field-line',
      )}
    >
      <Icon name={holder ? 'bolt' : 'user'} size={Math.round(size * 0.5)} />
    </span>
  )
}
