import type { Choice } from '@simple/contracts'
import { cx } from '@simple/ui-web'

export const choiceStyle = (color: string) => ({
  background: `var(--s-choice-${color})`,
  color: `var(--s-choice-${color}-ink)`,
})

export function ChoiceChip({ choice, className }: { choice: Choice; className?: string }) {
  return (
    <span
      className={cx('truncate rounded-lg px-2.5 py-0.5 text-[14px] font-medium', className)}
      style={choiceStyle(choice.color)}
    >
      {choice.name}
    </span>
  )
}
