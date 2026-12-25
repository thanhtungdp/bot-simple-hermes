import { contentUrl } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { cx } from '@simple/ui-web'
import { useMemo, useRef, useState } from 'react'
import { Virtualizer } from 'virtua'
import { useLocale } from '../../app/locale'
import { Loading } from './file-viewer'
import type { SheetReply, SheetRequest, SheetTable } from './sheet.worker'
import { useLoaded } from './use-loaded'

const ROW_HEIGHT = 36
const NUMBER_WIDTH = 52
const SAMPLE = 200

/** Đọc bảng tính ở luồng riêng để màn hình không đứng. */
function readSheets(request: SheetRequest, signal: AbortSignal) {
  return new Promise<SheetTable[]>((resolve, reject) => {
    const worker = new Worker(new URL('./sheet.worker.ts', import.meta.url), { type: 'module' })
    signal.addEventListener('abort', () => worker.terminate())
    worker.onmessage = ({ data }: MessageEvent<SheetReply>) => {
      worker.terminate()
      if ('error' in data) reject(new Error(data.error))
      else resolve(data.sheets)
    }
    worker.onerror = (event) => reject(new Error(event.message))
    worker.postMessage(request)
  })
}

export default function SheetView({ file }: { file: FileInfo }) {
  const { t, locale } = useLocale()
  const [active, setActive] = useState(0)
  const csv = !/\.xlsx$/i.test(file.name)
  const sheets = useLoaded(`${file.id}-${locale}`, (signal) =>
    readSheets({ url: contentUrl(file.id), csv, locale }, signal),
  )
  if (!sheets) return <Loading />
  const sheet = sheets[active]
  return (
    <div className="flex h-full flex-col">
      {sheet && sheet.rows.length > 0 ? (
        <Grid key={active} sheet={sheet} />
      ) : (
        <p className="grid flex-1 place-items-center text-muted">{t('files.sheetEmpty')}</p>
      )}
      {sheet?.cut && <p className="bg-secondary px-4 py-2 text-sm">{t('files.cut')}</p>}
      {sheets.length > 1 && (
        <nav
          aria-label={t('files.sheets')}
          className="flex shrink-0 gap-1 overflow-x-auto border-t border-line bg-surface px-2 py-1.5"
        >
          {sheets.map(({ name }, index) => (
            <button
              key={name}
              type="button"
              aria-current={index === active || undefined}
              onClick={() => setActive(index)}
              className={cx(
                'min-h-11 shrink-0 rounded-xl px-4 font-semibold',
                index === active ? 'row-selected text-accent' : 'text-muted hover:bg-hover',
              )}
            >
              {name}
            </button>
          ))}
        </nav>
      )}
    </div>
  )
}

function columnWidths({ rows, numeric }: SheetTable): number[] {
  const sample = rows.slice(0, SAMPLE)
  return numeric.map((_, column) => {
    const longest = sample.reduce((most, row) => Math.max(most, row[column]?.length ?? 0), 0)
    return Math.min(360, Math.max(72, longest * 9 + 28))
  })
}

function Grid({ sheet }: { sheet: SheetTable }) {
  const scroller = useRef<HTMLDivElement>(null)
  const widths = useMemo(() => columnWidths(sheet), [sheet])
  const total = widths.reduce((sum, width) => sum + width, NUMBER_WIDTH)
  return (
    <div ref={scroller} className="min-h-0 flex-1 overflow-auto bg-surface text-sm">
      <div style={{ width: total }}>
        <Virtualizer scrollRef={scroller} itemSize={ROW_HEIGHT}>
          {sheet.rows.map((row, index) => (
            <div
              // Hàng không bao giờ đổi chỗ, nên số hàng là khóa đúng.
              key={`r${index + 1}`}
              className={cx('flex border-b border-line', index === 0 && 'font-semibold')}
              style={{ height: ROW_HEIGHT }}
            >
              <span
                className="sticky left-0 grid shrink-0 place-items-center border-r border-line bg-secondary text-[12px] font-normal text-muted"
                style={{ width: NUMBER_WIDTH }}
              >
                {index + 1}
              </span>
              {widths.map((width, column) => (
                <span
                  key={`c${column + 1}`}
                  title={row[column]}
                  style={{ width }}
                  className={cx(
                    'shrink-0 truncate border-r border-line px-3 leading-9',
                    sheet.numeric[column] && 'text-right tabular-nums',
                  )}
                >
                  {row[column]}
                </span>
              ))}
            </div>
          ))}
        </Virtualizer>
      </div>
    </div>
  )
}
