import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cx } from '../cx'
import { Icon, type IconName } from './icon'
import { Spinner } from './spinner'

const VARIANTS = {
  primary: 'bg-accent text-on-accent',
  secondary: 'bg-secondary text-accent',
  danger: 'bg-danger text-on-signal',
  quiet: 'text-accent hover:bg-hover',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS
  icon?: IconName
  loading?: boolean
  children: ReactNode
}

export function Button({
  variant = 'primary',
  icon,
  loading = false,
  disabled,
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 font-semibold',
        'transition-[filter] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-55',
        VARIANTS[variant],
        className,
      )}
    >
      {loading ? <Spinner size={18} /> : icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  )
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName
  label: string
  filled?: boolean
}

/** Chỉ có icon nên `label` tự hiện thành tooltip, xem `tooltip.tsx`. */
export function IconButton({ icon, label, filled, className, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      aria-label={label}
      className={cx(
        'grid size-11 shrink-0 place-items-center rounded-full disabled:cursor-not-allowed disabled:opacity-45',
        filled ? 'bg-accent text-on-accent hover:brightness-95' : 'text-accent hover:bg-hover',
        className,
      )}
    >
      <Icon name={icon} />
    </button>
  )
}
