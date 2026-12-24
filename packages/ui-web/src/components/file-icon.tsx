import { FILE_COLORS, type FileColor } from '@simple/brand'

const PAGE = 'M6 0h17l11 11v27a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4Z'
const FOLD = 'M23 0l11 11h-8a3 3 0 0 1-3-3Z'

/** Loại hay gặp thì vẽ hình hoặc một chữ cái, còn lại ghi phần mở rộng. */
const LETTERS: Partial<Record<FileColor, string>> = { word: 'W', sheet: 'X', slides: 'P' }
const GLYPHS: Partial<Record<FileColor, string>> = {
  image: 'M9 32l6-8 4 5 3-3 5 6ZM23 19.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  video: 'M14 19v12l10-6Z',
  audio: 'M15 31V20l9-2v11M15 31a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM24 29a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  archive: 'M18 15v2M18 20v2M16 25h4v6h-4Z',
}
const MAX_LABEL = 4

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
  const glyph = GLYPHS[group]
  const letter = LETTERS[group]
  const label = letter ?? extension.slice(0, MAX_LABEL).toUpperCase()
  return (
    <svg
      aria-hidden="true"
      className="shrink-0"
      width={(size * 36) / 42}
      height={size}
      viewBox="0 0 36 42"
      style={{ color: FILE_COLORS[group] }}
    >
      <path d={PAGE} fill="currentColor" />
      <path d={FOLD} className="fill-surface" fillOpacity={0.4} />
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
