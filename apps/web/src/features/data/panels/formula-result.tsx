import { dataApi, describeError, TYPE_ICONS, typeLabel } from '@simple/chat-core'
import type { Field, FormulaChecked, FormulaColumn } from '@simple/contracts'
import { Icon } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { CellView } from '../cell-view'

const WAIT_MS = 300

/** Các cột đưa vào công thức được. Trống là đang tải. */
export function useFormulaColumns(tableId: string, fieldId: string | undefined) {
  const [columns, setColumns] = useState<FormulaColumn[]>()
  useEffect(() => {
    let alive = true
    dataApi.formulaColumns(tableId, fieldId).then(
      ({ items }) => alive && setColumns(items),
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [tableId, fieldId])
  return columns
}

/** Thử công thức trên vài dòng đầu, chờ người viết ngừng gõ một chút. */
export function useChecked(tableId: string, fieldId: string | undefined, text: string) {
  const { t } = useLocale()
  const [checked, setChecked] = useState<FormulaChecked>()
  useEffect(() => {
    if (!text) return setChecked(undefined)
    let alive = true
    const timer = setTimeout(() => {
      dataApi.checkFormula(tableId, { text, ...(fieldId && { fieldId }) }).then(
        (next) => alive && setChecked(next),
        (error) =>
          alive &&
          setChecked({ error: describeError(t, error), result: null, currency: null, samples: [] }),
      )
    }, WAIT_MS)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [tableId, fieldId, text, t])
  return checked
}

export function FormulaResult({ checked }: { checked: FormulaChecked }) {
  const { t } = useLocale()
  const { error, result, samples, currency } = checked
  if (error || !result) {
    return (
      <p role="alert" className="flex gap-2 text-[14px] text-danger">
        <span className="mt-0.5 shrink-0">
          <Icon name="alert" size={18} />
        </span>
        <span className="min-w-0 wrap-anywhere">{error}</span>
      </p>
    )
  }
  const field = { type: result, currency, choices: [] as Field['choices'] } as Field
  return (
    <div className="rounded-2xl bg-row px-4 py-3 text-[14px]">
      <p className="flex items-center gap-1.5 text-muted">
        {t('data.formulaResult')}
        <Icon name={TYPE_ICONS[result]} size={16} />
        {t(typeLabel(result))}
      </p>
      {samples.length === 0 && <p className="mt-1">{t('data.formulaNoRows')}</p>}
      {samples.map(({ title, value }, index) => (
        <p key={index} className="mt-1.5 flex justify-between gap-3">
          <span className="min-w-0 truncate">{title || t('data.unnamed')}</span>
          <span className="flex max-w-3/5 shrink-0 font-semibold">
            <CellView field={field} value={value} />
          </span>
        </p>
      ))}
    </div>
  )
}
