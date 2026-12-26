import { FormulaError } from './ast'

export type Token =
  | { t: 'num'; v: number }
  | { t: 'text'; v: string }
  | { t: 'ref'; v: string }
  | { t: 'name'; v: string }
  | { t: 'sign'; v: string }

/** 1.000 với người Việt là một nghìn, với máy là một. Hỏi lại thay vì tính sai. */
export const looksGrouped = (digits: string) => /^[1-9]\d{0,2}\.\d{3}$/.test(digits)

const PATTERNS: [RegExp, (match: RegExpExecArray) => Token | null][] = [
  [/\s+/y, () => null],
  [/\{([^{}]+)\}/y, ([, name = '']) => ({ t: 'ref', v: name.trim() })],
  [/["“”]([^"“”]*)["“”]/y, ([, text = '']) => ({ t: 'text', v: text })],
  [
    /(\d+(?:\.\d+)?)(%?)/y,
    ([, digits = '', percent]) => {
      if (looksGrouped(digits)) {
        throw new FormulaError(`Số ${digits} chưa rõ, hãy viết liền như ${digits.replace('.', '')}`)
      }
      return { t: 'num', v: Number(digits) / (percent ? 100 : 1) }
    },
  ],
  [/[a-z]+/iy, ([word]) => ({ t: 'name', v: word.toLowerCase() })],
  [
    /<>|!=|<=|>=|[-+*/&=<>(),;]/y,
    ([sign]) => ({ t: 'sign', v: sign === '!=' ? '<>' : sign === ';' ? ',' : sign }),
  ],
]
/** Chữ chép từ Word hay điện thoại hay kèm các dấu này. */
const TWINS: Record<string, string> = {
  '×': '*',
  '·': '*',
  '÷': '/',
  '−': '-',
  '–': '-',
  '≤': '<=',
  '≥': '>=',
  '≠': '<>',
}

export function tokenize(source: string): Token[] {
  const text = source.trim().replace(/^=/, '')
  const tokens: Token[] = []
  let at = 0
  scan: while (at < text.length) {
    const twin = TWINS[text[at] ?? '']
    if (twin) {
      tokens.push({ t: 'sign', v: twin })
      at += 1
      continue
    }
    for (const [pattern, make] of PATTERNS) {
      pattern.lastIndex = at
      const match = pattern.exec(text)
      if (!match) continue
      const token = make(match)
      if (token) tokens.push(token)
      at += match[0].length
      continue scan
    }
    if (text[at] === '{') throw new FormulaError('Có dấu { chưa đóng bằng }')
    if (text[at] === '"') throw new FormulaError('Có dấu nháy " chưa đóng')
    throw new FormulaError(
      `Không hiểu "${text.slice(at, at + 12)}". Tên cột đặt trong {…}, chữ đặt trong "…"`,
    )
  }
  return tokens
}
