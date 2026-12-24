import { Icon } from '@simple/ui-web'

export function FormError({ message }: { message: string | undefined }) {
  if (!message) return null
  return (
    <p role="alert" className="flex gap-2 rounded-2xl bg-danger-soft px-4 py-3 text-danger">
      <span className="mt-0.5 shrink-0">
        <Icon name="alert" size={18} />
      </span>
      {message}
    </p>
  )
}
