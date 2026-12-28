import type { Field, FieldType, RecordImported } from '@simple/contracts'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api'
import { NetworkError } from '../transport'
import { guessHeader, importRows, newFields, planColumns, type SheetRow } from './import-plan'
import { type ImportProgress, ImportRun, type ImportSend } from './import-run'

const field = (id: string, name: string, type: FieldType): Field => ({
  id,
  name,
  type,
  choices: [],
  tableId: 't',
  linkTableId: null,
  due: false,
  single: false,
  auto: null,
  currency: null,
  formula: null,
  position: 0,
  locked: false,
  sensitivity: 'normal' as const,
})
const SHEET: SheetRow[] = [
  ['BÁO CÁO ĐƠN HÀNG'],
  [],
  ['Mã đơn', 'gia tri', 'Trạng thái', 'Ngày', 'Tỷ lệ', ''],
  ...['Mới', 'Đang giao', 'mới', 'Mới', 'Đang giao', 'Mới', 'Mới'].map(
    (status, i): SheetRow => [`DH-${i}`, 1000 * i, status, '2026-12-01', `${i}.5`, null],
  ),
  [null, ' '],
]

describe('đọc file để nhập', () => {
  it('bỏ qua tên báo cáo ở trên, đoán loại cột và không đề nghị cột trống', () => {
    const header = guessHeader(SHEET)
    expect(header).toBe(2)
    const columns = planColumns(SHEET, header, { create: true, unnamed: 'Cột' })
    expect(columns.map(({ target }) => target)).toEqual([
      { create: 'text' },
      { create: 'money' },
      { create: 'select' },
      { create: 'date' },
      { create: 'number' },
      null,
    ])
    expect(columns[3]?.sample).toBe('01/12/2026')
    const fields = newFields(SHEET.slice(header + 1), columns)
    expect(fields.get(2)?.choices?.map(({ name }) => name)).toEqual(['Mới', 'Đang giao'])
  })

  it('ghép vào cột có sẵn không phân biệt dấu, cột file và cột tính sẵn không nhận dữ liệu', () => {
    const fields = [
      field('a', 'Số phiếu', 'auto'),
      field('b', 'Giá trị', 'money'),
      field('c', 'Ảnh', 'image'),
    ]
    const rows: SheetRow[] = [
      ['số phiếu', 'GIA TRI', 'Ảnh', 'Lạ'],
      ['PX-1', '1.5', 'a.png', 'x'],
      ['PX-2', '2.250', 'b.png', 'y'],
    ]
    const columns = planColumns(rows, 0, { fields, create: false, unnamed: 'Cột' })
    expect(columns.map(({ target }) => target)).toEqual([
      { field: 'a' },
      { field: 'b' },
      null,
      null,
    ])
    const mapped = new Map([
      [0, { id: 'a', type: 'auto' as const }],
      [1, { id: 'b', type: 'money' as const }],
    ])
    expect(importRows(rows, 0, mapped)).toEqual([
      { line: 2, fields: { b: 1.5 } },
      { line: 3, fields: { b: 2.25 } },
    ])
    expect(importRows(rows, 0, mapped, 'a')[0]?.fields).toEqual({ a: 'PX-1', b: 1.5 })
  })
})

describe('gửi từng phần', () => {
  const rows = Array.from({ length: 1_100 }, (_, i) => ({ line: i + 2, fields: { a: `${i}` } }))
  const reply = (count: number, issues: RecordImported['issues'] = []): RecordImported => ({
    created: count,
    updated: 0,
    skipped: issues.length,
    issues,
  })

  it('rớt mạng thì gửi lại đúng phần đó bằng cùng một mã, và chỉ đúng dòng trong file', async () => {
    const issue = { row: 3, field: 'Giá', message: 'sai' }
    const send = vi
      .fn<ImportSend>()
      .mockResolvedValueOnce(reply(500))
      .mockRejectedValueOnce(new NetworkError('network'))
      .mockResolvedValueOnce(reply(500, [issue]))
      .mockResolvedValueOnce(reply(100))
    const seen: ImportProgress[] = []
    const run = new ImportRun({ tableId: 't', rows }, (item) => seen.push(item), send, 0)
    const result = await run.run()
    expect(result).toMatchObject({ sent: 1_100, created: 1_100, skipped: 1 })
    expect(result.issues).toEqual([{ line: 505, field: 'Giá', message: 'sai' }])
    const keys = send.mock.calls.map(([body]) => body.idempotencyKey)
    expect(keys[1]).toBe(keys[2])
    expect(new Set(keys).size).toBe(3)
    expect(seen).toHaveLength(3)
  })

  it('lỗi khác thì dừng lại, bấm tiếp tục là đi tiếp từ phần đang dở', async () => {
    const send = vi
      .fn<ImportSend>()
      .mockResolvedValueOnce(reply(500))
      .mockRejectedValueOnce(new ApiError(403, 'forbidden', 'Hết quyền'))
      .mockResolvedValue(reply(300))
    const run = new ImportRun({ tableId: 't', rows }, () => {}, send, 0)
    await expect(run.run()).rejects.toThrow('Hết quyền')
    expect(run.progress.sent).toBe(500)
    expect((await run.run()).sent).toBe(1_100)
  })

  it('dòng dài thì chia nhỏ hơn để không vượt giới hạn mỗi lần gửi', async () => {
    const long = Array.from({ length: 200 }, (_, i) => ({
      line: i,
      fields: { a: 'ệ'.repeat(5000) },
    }))
    const send = vi.fn<ImportSend>(async ({ records }) => reply(records.length))
    await new ImportRun({ tableId: 't', rows: long }, () => {}, send, 0).run()
    expect(send.mock.calls.length).toBeGreaterThan(3)
  })
})
