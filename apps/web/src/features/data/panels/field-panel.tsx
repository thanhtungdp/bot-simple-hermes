import {
  ApiError,
  type ColumnType,
  columnType,
  dataApi,
  describeError,
  PRIMARY_TYPES,
  TYPE_ICONS,
  targetsOf,
  typeLabel,
} from '@simple/chat-core'
import type { Currency, Field, FieldType, NewField, Table } from '@simple/contracts'
import { currencyFor, DEFAULT_CURRENCY, FIELD_TYPES } from '@simple/contracts/table-values'
import { Button, cx, Icon, Select, Switch, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useTask } from '../../../lib/use-task'
import { FormError } from '../../auth/form-error'
import { ConfirmDialog } from '../../settings/confirm-dialog'
import { SensitivityPick } from '../sensitivity'
import { useData, useDataStore } from '../use-data'
import { AutoOptions, FRESH_AUTO } from './auto-options'
import { ChoicesEditor, freshChoice } from './choices-editor'
import { CurrencyPick } from './currency-pick'
import { FormulaEditor } from './formula-editor'
import { LookupEditor } from './lookup-editor'
import { Panel } from './panel'

function TypePicker(props: {
  value: ColumnType
  options: readonly ColumnType[]
  onChange: (type: ColumnType) => void
}) {
  const { t } = useLocale()
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{t('data.fieldType')}</legend>
      <div className="flex flex-wrap gap-2">
        {props.options.map((type) => (
          <button
            key={type}
            type="button"
            aria-pressed={type === props.value}
            onClick={() => props.onChange(type)}
            className={cx(
              'flex h-11 items-center gap-2 rounded-full border-[1.5px] px-4 text-[14px] font-semibold',
              type === props.value ? 'border-accent bg-accent text-on-accent' : 'border-line',
            )}
          >
            <Icon name={TYPE_ICONS[type]} size={18} />
            {t(typeLabel(type))}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** Thêm một cột, hoặc sửa cột đang có. */
export function FieldPanel(props: { table: Table; field: Field | undefined; onClose: () => void }) {
  const { t, locale } = useLocale()
  const store = useDataStore()
  const bases = useData((state) => state.bases) ?? []
  const { table, field, onClose } = props
  const isPrimary = field !== undefined && table.fields[0]?.id === field.id
  const [name, setName] = useState(field?.name ?? '')
  const [shown, setShown] = useState<ColumnType>(field ? columnType(field) : 'text')
  const type: FieldType = shown === 'lookup' ? 'formula' : shown
  const [auto, setAuto] = useState(field?.auto ?? FRESH_AUTO)
  const [borrowed, setBorrowed] = useState('')
  const [formula, setFormula] = useState(field?.formula?.text ?? '')
  const [level, setLevel] = useState(field?.sensitivity ?? 'normal')
  const [currency, setCurrency] = useState<Currency | null>(
    field?.type === 'money'
      ? (field.currency ?? DEFAULT_CURRENCY)
      : (table.fields.find((item) => item.type === 'money')?.currency ?? currencyFor(locale)),
  )
  // Công thức ra tiền: trống là theo các cột tiền được dùng, chỉ gửi lên khi người dùng tự chọn.
  const [chosen, setChosen] = useState<Currency | null>()
  const [due, setDue] = useState(field?.due ?? false)
  const [single, setSingle] = useState(field?.single ?? false)
  const [choices, setChoices] = useState(() =>
    field?.type === 'select'
      ? field.choices.map((choice) => ({ ...choice, key: choice.id }))
      : [freshChoice(0), freshChoice(1)],
  )
  const targets = bases.flatMap((base) =>
    base.tables.map((item) => ({ value: item.id, label: `${base.name}: ${item.name}` })),
  )
  const [linkTableId, setLinkTableId] = useState(
    field?.linkTableId ?? targets.find(({ value }) => value !== table.id)?.value ?? table.id,
  )
  const [asking, setAsking] = useState<{ kind: 'loss'; message: string } | { kind: 'delete' }>()
  const { busy, error, run } = useTask()

  const converting = field !== undefined && type !== field.type
  const options: readonly ColumnType[] = isPrimary
    ? targetsOf(field.type).filter((item) => PRIMARY_TYPES.includes(item))
    : field?.type === 'formula'
      ? ['formula', 'lookup']
      : field
        ? targetsOf(field.type)
        : [...FIELD_TYPES, 'lookup']

  const save = async (acceptLoss = false) => {
    const kept = choices
      .filter((choice) => choice.name.trim())
      .map(({ key: _, name: label, ...rest }) => ({ ...rest, name: label.trim() }))
    const body: NewField = { name: name.trim(), type }
    // Đổi từ chữ sang lựa chọn thì các chữ đang có tự thành lựa chọn.
    if (type === 'select' && !converting) body.choices = kept
    if (type === 'date') body.due = due
    if (type === 'money' && currency) body.currency = currency
    if (type === 'auto') body.auto = auto
    if (type === 'formula') body.formula = formula.trim()
    if (type === 'link') body.single = single
    if (type === 'link' && !field) body.linkTableId = linkTableId
    try {
      const { id } = field
        ? await dataApi.updateField(field.id, {
            ...body,
            ...(type === 'formula' && chosen !== undefined && { currency: chosen }),
            acceptLoss,
          })
        : await dataApi.createField(table.id, {
            ...body,
            ...(type === 'formula' && chosen && { currency: chosen }),
          })
      if (level !== (field?.sensitivity ?? 'normal')) {
        await dataApi.setLabels(table.id, { fields: [{ fieldId: id, level }] })
      }
    } catch (failure) {
      if (converting && !acceptLoss && failure instanceof ApiError && failure.status === 409) {
        return setAsking({ kind: 'loss', message: failure.message })
      }
      throw failure
    }
    await store.refreshTable(table.id)
    onClose()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(() => save())
  }
  return (
    <Panel title={field ? t('data.editField') : t('data.addField')} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <TextField
          label={t('data.fieldName')}
          value={name}
          onChange={setName}
          maxLength={80}
          required
          autoFocus
        />
        <TypePicker value={shown} options={options} onChange={setShown} />
        {isPrimary && <p className="text-[13px] text-muted">{t('data.primaryHint')}</p>}
        {type === 'select' && converting && (
          <p className="text-[13px] text-muted">{t('data.toChoices')}</p>
        )}
        {type === 'select' && !converting && (
          <ChoicesEditor choices={choices} onChange={setChoices} />
        )}
        {type === 'link' && !field && (
          <Select
            label={t('data.linkTo')}
            options={targets}
            value={linkTableId}
            onChange={setLinkTableId}
          />
        )}
        {type === 'link' && (
          <Switch label={t('data.linkSingle')} checked={single} onChange={setSingle} />
        )}
        {type === 'money' && <CurrencyPick value={currency} onChange={setCurrency} />}
        {type === 'auto' && <AutoOptions value={auto} onChange={setAuto} />}
        {shown === 'lookup' && (
          <LookupEditor
            table={table}
            fieldId={field?.id}
            value={formula}
            onChange={(text, target) => {
              setFormula(text)
              // Chưa ai đặt tên thì lấy luôn tên cột bên kia.
              setName((old) => (old && old !== borrowed ? old : target))
              setBorrowed(target)
            }}
          />
        )}
        {shown === 'formula' && (
          <FormulaEditor
            table={table}
            fieldId={field?.id}
            value={formula}
            onChange={setFormula}
            currency={chosen ?? field?.currency ?? null}
            onCurrency={setChosen}
          />
        )}
        {type === 'date' && (
          <Switch
            label={
              <span>
                <span className="block font-semibold">{t('data.due')}</span>
                <span className="block text-[13px] text-muted">{t('data.dueHint')}</span>
              </span>
            }
            checked={due}
            onChange={setDue}
          />
        )}
        <SensitivityPick value={level} isPrimary={isPrimary} onChange={setLevel} />
        <FormError message={error ? describeError(t, error) : undefined} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={busy} disabled={type === 'formula' && !formula.trim()}>
            {t('data.saveField')}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          {field && !isPrimary && (
            <Button
              variant="quiet"
              className="text-danger"
              onClick={() => setAsking({ kind: 'delete' })}
            >
              {t('data.deleteField')}
            </Button>
          )}
        </div>
      </form>
      {asking?.kind === 'loss' && (
        <ConfirmDialog
          title={t('data.changeType')}
          body={asking.message}
          action={t('data.changeAnyway')}
          danger
          onConfirm={() => save(true)}
          onClose={() => setAsking(undefined)}
        />
      )}
      {asking?.kind === 'delete' && field && (
        <ConfirmDialog
          title={`${t('data.deleteField')}: ${field.name}`}
          body={t('data.trashHint')}
          action={t('data.deleteField')}
          danger
          onConfirm={async () => {
            await dataApi.deleteField(field.id)
            await store.refreshTable(table.id)
            onClose()
          }}
          onClose={() => setAsking(undefined)}
        />
      )}
    </Panel>
  )
}
