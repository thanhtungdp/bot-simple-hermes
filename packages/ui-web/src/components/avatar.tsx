import { initialsOf, PERSON_INK, personColor } from '@simple/brand'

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
      className="grid shrink-0 place-items-center rounded-full font-semibold"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        color: PERSON_INK,
        backgroundColor: personColor(name),
      }}
    >
      {initialsOf(name)}
    </span>
  )
}
