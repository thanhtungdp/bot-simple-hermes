import { TYPE_ICONS } from '@simple/chat-core'
import type { Currency, Table } from '@simple/contracts'
import { MAX_FORMULA } from '@simple/contracts/table-values'
import type { MessageKey } from '@simple/i18n'
import { Icon, TextArea } from '@simple/ui-web'
import { useLayoutEffect, useRef } from 'react'
import { useLocale } from '../../../app/locale'
import { CurrencyPick } from './currency-pick'
import { FormulaResult, useChecked, useFormulaColumns } from './formula-result'
import { insertAt, recipesFor, refOf } from './formula-text'

const FUNCTIONS = ['SUM', 'COUNT', 'AVG', 'IF', 'ROUND', 'MIN', 'MAX', 'TODAY', 'ISBLANK'] as const
const CHIP =
  'flex h-9 max-w-full items-center gap-1.5 rounded-full border-[1.5px] border-line px-3 text-[13px] font-semibold hover:border-accent'

/** Ô soạn công thức: bấm để chèn cột và hàm, thấy ngay kết quả trên vài dòng đầu. */
export function FormulaEditor(props: {
  table: Table
  fieldId: string | undefined
  value: string
  onChange: (value: string) => void
  /** Đơn vị khi kết quả là tiền. */
  currency: Currency | null
  onCurrency: (value: Currency | null) => void
}) {
  const { t } = useLocale()
  const { table, fieldId, value, onChange } = props
  const box = useRef<HTMLTextAreaElement>(null)
  const caret = useRef<number>(undefined)
  const columns = useFormulaColumns(table.id, fieldId) ?? []
  const text = value.trim()
  const checked = useChecked(table.id, fieldId, text)
  const own = props.currency === checked?.currency ? null : props.currency
  const inferred = checked?.currency ? ` (${checked.currency})` : ''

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
      {text && checked && (
        <FormulaResult checked={{ ...checked, currency: own ?? checked.currency }} />
      )}
      {text && checked?.result === 'money' && (
        <CurrencyPick
          auto={`${t('data.currencyAuto')}${inferred}`}
          value={own}
          onChange={props.onCurrency}
        />
      )}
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
