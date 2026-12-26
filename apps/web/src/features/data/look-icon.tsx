import type { Look } from '@simple/contracts'
import { cx, Icon } from '@simple/ui-web'
import { choiceStyle } from './choice-chip'

const SIZES = {
  small: { box: 'size-7 rounded-lg', icon: 16 },
  normal: { box: 'size-9 rounded-xl', icon: 20 },
  large: { box: 'size-11 rounded-xl', icon: 24 },
}

/** Ô vuông màu có icon của bộ dữ liệu hoặc bảng. */
export function LookIcon({ look, size = 'normal' }: { look: Look; size?: keyof typeof SIZES }) {
  const { box, icon } = SIZES[size]
  return (
    <span style={choiceStyle(look.color)} className={cx('grid shrink-0 place-items-center', box)}>
      <Icon name={look.icon} size={icon} />
    </span>
  )
}
