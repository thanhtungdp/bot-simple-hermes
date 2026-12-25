import {
  FILE_COLORS,
  FILE_FOLD,
  FILE_GLYPHS,
  FILE_PAGE,
  type FileColor,
  fileLabel,
} from '@simple/brand'

/** Hình trang giấy gập góc, màu theo loại file. `extension` là phần mở rộng, chữ thường. */
export function FileIcon({
  group,
  extension,
  size = 40,
}: {
  group: FileColor
  extension: string
  size?: number
}) {
  const glyph = FILE_GLYPHS[group]
  const label = fileLabel(group, extension)
  const letter = label.length === 1
  return (
    <svg
      aria-hidden="true"
      className="shrink-0"
      width={(size * 36) / 42}
      height={size}
      viewBox="0 0 36 42"
      style={{ color: FILE_COLORS[group] }}
    >
      <path d={FILE_PAGE} fill="currentColor" />
      <path d={FILE_FOLD} className="fill-surface" fillOpacity={0.4} />
      {glyph ? (
        <path
          d={glyph}
          className="fill-surface stroke-surface"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <text
          x={18}
          y={letter ? 33 : 31}
          textAnchor="middle"
          className="fill-surface font-sans font-bold"
          fontSize={letter ? 18 : label.length > 3 ? 10 : 12}
        >
          {label}
        </text>
      )}
    </svg>
  )
}
