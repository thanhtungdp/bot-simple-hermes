import { decimalsOf, type Field, type FieldType, kindOf, symbolOf } from '@simple/contracts'
import { zip } from './zip'

export type Cell = string | number | boolean | null
export type Column = Pick<Field, 'name' | 'type' | 'formula' | 'currency'>
type Rows = AsyncIterable<readonly (readonly Cell[])[]>

/** Excel chỉ chứa được chừng này dòng, kể cả dòng tên cột. */
export const EXCEL_ROWS = 1_048_576
const EXCEL_TEXT = 32_767
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const DOC = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006'
const KIND = 'application/vnd.openxmlformats-officedocument.spreadsheetml'

/** Thứ tự kiểu trong `stylesOf` bên dưới. Từ `money` trở đi là từng đơn vị tiền có trong bảng. */
const STYLE = { plain: 0, head: 1, date: 2, money: 3 } as const

const currenciesOf = (columns: readonly Column[]) => [
  ...new Set(columns.flatMap((column) => (kindOf(column) === 'money' ? [column.currency] : []))),
]
/** Tiền vẫn là số thật, chỉ hiện kèm ký hiệu: `1.250 ₫`, `$1,250.00`. */
function moneyFormat(currency: string | null) {
  if (!currency) return '#,##0.00'
  const decimals = decimalsOf(currency)
  const number = decimals ? `#,##0.${'0'.repeat(decimals)}` : '#,##0'
  const symbol = `"${symbolOf(currency)}"`
  return decimals ? `${symbol}${number}` : `${number}\\ ${symbol}`
}

const FIRST_FORMAT = 165
function stylesOf(columns: readonly Column[]) {
  const formats = currenciesOf(columns).map((currency, index) => ({
    id: FIRST_FORMAT + index,
    code: escapeXml(moneyFormat(currency)),
  }))
  const extra = formats.map(({ id, code }) => `<numFmt numFmtId="${id}" formatCode="${code}"/>`)
  const cells = formats.map(
    ({ id }) =>
      `<xf numFmtId="${id}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`,
  )
  return `${HEAD}<styleSheet xmlns="${MAIN}">
<numFmts count="${1 + formats.length}"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/>${extra.join('')}</numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${3 + cells.length}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>${cells.join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`
}

const WIDTHS: Partial<Record<FieldType, number>> = {
  number: 13,
  money: 16,
  date: 13,
  check: 12,
  auto: 13,
  phone: 16,
  text: 28,
  link: 28,
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }

/** Bỏ các ký tự điều khiển mà XML cấm, nếu không Excel báo file hỏng. */
export const escapeXml = (text: string) =>
  text
    // biome-ignore lint/suspicious/noControlCharactersInRegex: đúng là đang tìm ký tự điều khiển
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/[&<>"]/g, (char) => ESCAPES[char] ?? char)

/** Tên trang tính không được có vài dấu, dài nhất 31 chữ và không trống. */
export const sheetName = (name: string) =>
  name
    .replace(/[[\]:*?/\\]/g, ' ')
    .trim()
    .replace(/^'+|'+$/g, '')
    .slice(0, 31) || 'Sheet1'

const columnName = (index: number): string =>
  index < 26
    ? String.fromCharCode(65 + index)
    : columnName(Math.floor(index / 26) - 1) + String.fromCharCode(65 + (index % 26))

const DAY = 86_400_000
/** Excel đếm ngày từ cuối 1899, và đếm sai trước 1/3/1900 nên các ngày đó để dạng chữ. */
function serialOf(iso: string): number | null {
  const days = (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / DAY
  return Number.isInteger(days) && days >= 61 ? days : null
}

const textCell = (at: string, text: string, style: number) =>
  `<c r="${at}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(text.slice(0, EXCEL_TEXT))}</t></is></c>`

function cellXml(at: string, value: Cell | undefined, type: FieldType, money: number): string {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'boolean') return `<c r="${at}" t="b"><v>${value ? 1 : 0}</v></c>`
  if (typeof value === 'number') {
    return `<c r="${at}" s="${type === 'money' ? money : STYLE.plain}"><v>${value}</v></c>`
  }
  const serial = type === 'date' ? serialOf(value) : null
  return serial === null
    ? textCell(at, value, STYLE.plain)
    : `<c r="${at}" s="${STYLE.date}"><v>${serial}</v></c>`
}

async function* sheet(columns: readonly Column[], rows: Rows): AsyncGenerator<string> {
  const names = columns.map((_, index) => columnName(index))
  const types = columns.map(kindOf)
  const currencies = currenciesOf(columns)
  const money = columns.map(({ currency }) => STYLE.money + currencies.indexOf(currency))
  const widths = types.map((type, index) => {
    const at = index + 1
    return `<col min="${at}" max="${at}" width="${WIDTHS[type] ?? 20}" customWidth="1"/>`
  })
  const head = columns.map(({ name }, index) => textCell(`${names[index]}1`, name, STYLE.head))
  yield `${HEAD}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.join('')}</cols><sheetData><row r="1">${head.join('')}</row>`
  let line = 1
  for await (const batch of rows) {
    let text = ''
    for (const row of batch) {
      line += 1
      const cells = types.map((type, i) =>
        cellXml(`${names[i]}${line}`, row[i], type, money[i] ?? 0),
      )
      text += `<row r="${line}">${cells.join('')}</row>`
    }
    yield text
  }
  yield `</sheetData><autoFilter ref="A1:${names.at(-1)}${line}"/></worksheet>`
}

/** File Excel một trang: số, tiền và ngày là số thật nên cộng và lọc được ngay. */
export const xlsx = (title: string, columns: readonly Column[], rows: Rows) =>
  zip([
    {
      name: '[Content_Types].xml',
      content: [
        `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${KIND}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${KIND}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${KIND}.styles+xml"/></Types>`,
      ],
    },
    {
      name: '_rels/.rels',
      content: [
        `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${DOC}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      ],
    },
    {
      name: 'xl/workbook.xml',
      content: [
        `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${DOC}"><sheets><sheet name="${escapeXml(sheetName(title))}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      ],
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content: [
        `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${DOC}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${DOC}/styles" Target="styles.xml"/></Relationships>`,
      ],
    },
    { name: 'xl/styles.xml', content: [stylesOf(columns)] },
    { name: 'xl/worksheets/sheet1.xml', content: sheet(columns, rows) },
  ])
