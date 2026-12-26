import { dataApi, describeError } from '@simple/chat-core'
import type { Field, FormulaChecked, FormulaColumn, Table } from '@simple/contracts'
import { MAX_FORMULA } from '@simple/contracts/table-values'
import type { MessageKey } from '@simple/i18n'
import { Icon, TextArea } from '@simple/ui-web'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { CellView } from '../cell-view'
import { TYPE_ICONS, typeLabel } from './field-types'
import { insertAt, recipesFor, refOf } from './formula-text'

const FUNCTIONS = ['SUM', 'COUNT', 'AVG', 'IF', 'ROUND', 'MIN', 'MAX', 'TODAY', 'ISBLANK'] as const
const WAIT_MS = 300
const CHIP =
  'flex h-9 max-w-full items-center gap-1.5 rounded-full border-[1.5px] border-line px-3 text-[13px] font-semibold hover:border-accent'

function Result({ checked }: { checked: FormulaChecked }) {
  const { t } = useLocale()
  const { error, result, samples } = checked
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
  const field = { type: result, choices: [] as Field['choices'] } as Field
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

/** Ô soạn công thức: bấm để chèn cột và hàm, thấy ngay kết quả trên vài dòng đầu. */
export function FormulaEditor(props: {
  table: Table
  fieldId: string | undefined
  value: string
  onChange: (value: string) => void
}) {
  const { t } = useLocale()
  const { table, fieldId, value, onChange } = props
  const box = useRef<HTMLTextAreaElement>(null)
  const caret = useRef<number>(undefined)
  const [columns, setColumns] = useState<FormulaColumn[]>([])
  const [checked, setChecked] = useState<FormulaChecked>()

  useEffect(() => {
    let alive = true
    dataApi.formulaColumns(table.id, fieldId).then(
      ({ items }) => alive && setColumns(items),
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [table.id, fieldId])

  const text = value.trim()
  useEffect(() => {
    if (!text) return setChecked(undefined)
    let alive = true
    const timer = setTimeout(() => {
      dataApi.checkFormula(table.id, { text, ...(fieldId && { fieldId }) }).then(
        (next) => alive && setChecked(next),
        (error) =>
          alive && setChecked({ error: describeError(t, error), result: null, samples: [] }),
      )
    }, WAIT_MS)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [table.id, fieldId, text, t])

  // Đặt lại con trỏ ngay khi ô nhập nhận chữ mới, để gõ tiếp liền tay không bị lệch.
  useLayoutEffect(() => {
    if (caret.current === undefined) return
    box.current?.setSelectionRange(caret.current, caret.current)
    caret.current = undefined
  }, [value])

  const put = (make: (before: string) => string) => {
    const area = box.current
    const start = area?.selectionStart ?? value.length
    const next = insertAt(value, start, area?.selectionEnd ?? start, make)
    onChange(next.text)
    area?.focus()
    caret.current = next.at
  }

  const groups = [...new Set(columns.map(({ table: name }) => name))]
  const recipes = recipesFor(columns, t)
  return (
    <div className="flex flex-col gap-4">
      <TextArea
        label={t('data.formula')}
        placeholder={t('data.formulaPlaceholder')}
        value={value}
        onChange={onChange}
        maxLength={MAX_FORMULA}
        boxRef={box}
      />
      {text && checked && <Result checked={checked} />}
      {!text && recipes.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold">{t('data.formulaRecipes')}</h3>
          <div className="flex flex-col gap-2">
            {recipes.map(({ label, formula }) => (
              <button
                key={formula}
                type="button"
                onClick={() => onChange(formula)}
                className="rounded-2xl border-[1.5px] border-line px-4 py-2.5 text-left hover:border-accent"
              >
                <span className="block font-semibold">{label}</span>
                <span className="block text-[13px] text-muted wrap-anywhere">{formula}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      <section>
        <h3 className="mb-2 text-sm font-semibold">{t('data.formulaColumns')}</h3>
        {groups.map((group) => (
          <div key={group ?? ''} className="mb-3">
            {group && (
              <p className="mb-1.5 text-[13px] text-muted">
                {t('data.formulaFrom', { table: group })}
              </p>
            )}
            <div className="flex flex-wrap gap-1.5">
              {columns
                .filter(({ table: name }) => name === group)
                .map((column) => (
                  <button
                    key={column.name}
                    type="button"
                    title={column.many ? t('data.formulaMany') : undefined}
                    onClick={() => put((before) => refOf(column, before))}
                    className={CHIP}
                  >
                    <span className="shrink-0 text-muted">
                      <Icon name={TYPE_ICONS[column.type]} size={16} />
                    </span>
                    <span className="truncate">
                      {group ? column.name.slice(group.length + 1) : column.name}
                    </span>
                  </button>
                ))}
            </div>
          </div>
        ))}
      </section>
      <section>
        <h3 className="mb-2 text-sm font-semibold">{t('data.formulaFunctions')}</h3>
        <div className="flex flex-wrap gap-1.5">
          {FUNCTIONS.map((name) => (
            <button
              key={name}
              type="button"
              title={t(`data.fn.${name}` as MessageKey)}
              onClick={() => put(() => (name === 'TODAY' ? 'TODAY()' : `${name}(`))}
              className={CHIP}
            >
              {name}
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
