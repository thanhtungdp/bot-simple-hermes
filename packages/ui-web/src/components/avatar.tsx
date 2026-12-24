import { personColor } from '@simple/brand'

/** Hai chữ cái đầu, theo cách gọi tên tiếng Việt. */
export const initialsOf = (name: string) => {
  const words = name.trim().split(/\s+/)
  const picked = words.length > 1 ? [words.at(-2), words.at(-1)] : words
  return picked.map((word) => word?.[0]?.toUpperCase() ?? '').join('')
}

export function Avatar(props: { name: string; size?: number; image?: string }) {
  const { name, size = 44, image } = props
  if (image) {
    return (
      <img
        src={image}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    )
  }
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
      {initialsOf(name)}
    </span>
  )
}
