import { personColor } from '@simple/brand'

const initials = (name: string) => {
  const words = name.trim().split(/\s+/)
  const picked = words.length > 1 ? [words.at(-2), words.at(-1)] : words
  return picked.map((word) => word?.[0]?.toUpperCase() ?? '').join('')
}

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-full font-semibold text-ink"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        backgroundColor: personColor(name),
      }}
    >
      {initials(name)}
    </span>
  )
}
