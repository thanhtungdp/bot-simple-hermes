import { VIEW_LOOKS } from '@simple/chat-core'
import type { ViewType } from '@simple/contracts'
import { Icon } from '@simple/ui-web'

export function ViewIcon({ type, size = 18 }: { type: ViewType; size?: number }) {
  const { icon, color } = VIEW_LOOKS[type]
  return (
    <span style={{ color: `var(--s-choice-${color}-ink)` }}>
      <Icon name={icon} size={size} />
    </span>
  )
}
