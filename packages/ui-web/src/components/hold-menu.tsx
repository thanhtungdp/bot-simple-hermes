import { Dialog } from '@base-ui/react/dialog'
import { Popover } from '@base-ui/react/popover'
import { type ReactNode, useState, useSyncExternalStore } from 'react'
import { cx } from '../cx'
import { Icon, type IconName } from './icon'

export interface HoldAction {
  icon: IconName
  label: string
  onClick: () => void
  danger?: boolean
}

/** Một thứ trên màn hình, hoặc một điểm như chỗ con trỏ chuột. */
export type MenuAnchor = Pick<Element, 'getBoundingClientRect'> | null

export interface HoldMenuProps {
  label: string
  /** Thứ đang được giữ. Bảng mở ra ngay cạnh nó. */
  anchor: MenuAnchor
  /** Canh theo mép trái hay mép phải của thứ đang được giữ. */
  align?: 'start' | 'end'
  /** Phía mở bảng khi dùng chuột. */
  side?: 'bottom' | 'right'
  /** Hàng nằm trên cùng, ví dụ các cảm xúc. */
  top?: ReactNode
  /** Việc hay dùng đứng trước. */
  actions: HoldAction[]
  moreLabel: string
  onClose: () => void
}

const TOUCH = '(hover: none), (max-width: 599px)'
/** Thanh dưới đáy điện thoại chỉ chứa ngần này nút, còn lại nằm sau nút cuối. */
const BAR_SIZE = 4
const PILL_HEIGHT = 56
/** Sáu cảm xúc, mỗi ô 44px, cộng viền. */
const PILL_WIDTH = 278
const EDGE = 8

const useTouch = () =>
  useSyncExternalStore(
    (notify) => {
      const list = matchMedia(TOUCH)
      list.addEventListener('change', notify)
      return () => list.removeEventListener('change', notify)
    },
    () => matchMedia(TOUCH).matches,
  )

/** Mở khi giữ tay vào một thứ, hoặc bấm chuột phải. Điện thoại: nút nằm sát đáy, vừa tầm ngón cái. */
export function HoldMenu(props: HoldMenuProps) {
  return useTouch() ? <TouchMenu {...props} /> : <PointerMenu {...props} />
}

function ActionRow({ icon, label, onClick, danger }: HoldAction) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'flex min-h-11 w-full items-center gap-3 rounded-full px-4 text-left hover:bg-hover',
        danger && 'text-danger',
      )}
    >
      <span className={danger ? undefined : 'text-muted'}>
        <Icon name={icon} size={18} />
      </span>
      {label}
    </button>
  )
}

function PointerMenu(props: HoldMenuProps) {
  const { label, anchor, align = 'start', side = 'bottom', top, actions, onClose } = props
  return (
    <Popover.Root open onOpenChange={(next) => !next && onClose()}>
      <Popover.Portal>
        <Popover.Positioner
          anchor={anchor}
          side={side}
          align={align}
          sideOffset={4}
          collisionPadding={EDGE}
          className="z-50"
        >
          <Popover.Popup
            aria-label={label}
            className="min-w-56 animate-pop rounded-[26px] border border-line bg-surface p-1 shadow-pop outline-none"
          >
            {top && <div className="mb-1 flex border-b border-line pb-1">{top}</div>}
            {actions.map((action) => (
              <ActionRow key={action.label} {...action} />
            ))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

function BarButton({ icon, label, onClick, danger }: HoldAction) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-center text-[13px] leading-tight active:bg-hover',
        danger && 'text-danger',
      )}
    >
      <Icon name={icon} size={22} />
      {label}
    </button>
  )
}

/** Hàng cảm xúc nằm ngay trên thứ đang giữ, không bao giờ ra ngoài màn hình. */
function pillPlace(anchor: MenuAnchor, align: 'start' | 'end') {
  const box = anchor?.getBoundingClientRect()
  const top = Math.max(EDGE, (box?.top ?? innerHeight / 2) - PILL_HEIGHT - EDGE)
  const furthest = innerWidth - PILL_WIDTH - EDGE
  const near = (gap: number) => Math.max(EDGE, Math.min(gap, furthest))
  return align === 'start'
    ? { top, left: near(box?.left ?? EDGE) }
    : { top, right: near(innerWidth - (box?.right ?? innerWidth)) }
}

function TouchMenu(props: HoldMenuProps) {
  const { label, anchor, align = 'start', top, actions, moreLabel, onClose } = props
  const [expanded, setExpanded] = useState(false)
  const [place] = useState(() => pillPlace(anchor, align))
  const folded = actions.length > BAR_SIZE && !expanded
  const shown = folded ? actions.slice(0, BAR_SIZE - 1) : actions
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40" />
        <Dialog.Popup aria-label={label} className="z-50 outline-none">
          {top && !expanded && (
            <div
              style={place}
              className="fixed z-50 flex max-w-[calc(100vw-16px)] animate-pop glass rounded-full border border-line bg-surface p-1.5 shadow-pop"
            >
              {top}
            </div>
          )}
          <div className="fixed inset-x-0 bottom-0 z-50 animate-pop rounded-t-3xl border-t border-line bg-surface px-2 pt-2 pb-[calc(8px+env(safe-area-inset-bottom))] shadow-pop">
            {expanded ? (
              actions.map((action) => <ActionRow key={action.label} {...action} />)
            ) : (
              <div className="mx-auto flex max-w-120">
                {shown.map((action) => (
                  <BarButton key={action.label} {...action} />
                ))}
                {folded && (
                  <BarButton icon="more" label={moreLabel} onClick={() => setExpanded(true)} />
                )}
              </div>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
