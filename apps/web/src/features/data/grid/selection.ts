export interface Cell {
  row: number
  col: number
}
/** Ô đang chọn và góc đối diện của vùng chọn. */
export interface Selection {
  anchor: Cell
  focus: Cell
}

export const single = (row: number, col: number): Selection => ({
  anchor: { row, col },
  focus: { row, col },
})

export const boxOf = ({ anchor, focus }: Selection) => ({
  top: Math.min(anchor.row, focus.row),
  bottom: Math.max(anchor.row, focus.row),
  left: Math.min(anchor.col, focus.col),
  right: Math.max(anchor.col, focus.col),
})

const STEPS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  PageUp: [-15, 0],
  PageDown: [15, 0],
}

const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value))

/** Vùng chọn sau một phím di chuyển. Phím khác thì trả về `undefined`. */
export function moved(
  selection: Selection,
  key: { key: string; shift: boolean; far: boolean },
  size: { rows: number; cols: number },
): Selection | undefined {
  const lastRow = size.rows - 1
  const lastCol = size.cols - 1
  const { anchor, focus } = selection
  if (key.key === 'Tab') {
    return single(anchor.row, clamp(anchor.col + (key.shift ? -1 : 1), lastCol))
  }
  const from = key.shift ? focus : anchor
  let to: Cell
  if (key.key === 'Home') to = { row: key.far ? 0 : from.row, col: 0 }
  else if (key.key === 'End') to = { row: key.far ? lastRow : from.row, col: lastCol }
  else {
    const step = STEPS[key.key]
    if (!step) return undefined
    const [down, right] = step
    to = key.far
      ? {
          row: down ? (down > 0 ? lastRow : 0) : from.row,
          col: right ? (right > 0 ? lastCol : 0) : from.col,
        }
      : { row: clamp(from.row + down, lastRow), col: clamp(from.col + right, lastCol) }
  }
  return key.shift ? { anchor, focus: to } : { anchor: to, focus: to }
}
