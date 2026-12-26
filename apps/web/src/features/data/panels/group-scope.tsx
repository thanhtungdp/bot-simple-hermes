import { dataApi, describeError } from '@simple/chat-core'
import type { BaseSharing, DataLevel, GroupLimits, Table } from '@simple/contracts'
import { cx, Icon, Select, toast } from '@simple/ui-web'
import { type ReactNode, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { RowRulePick } from './row-rule-pick'

type Level = DataLevel | 'none'
type Shared = BaseSharing['groups'][number]
type FieldLimit = GroupLimits['fields'][number]

/** Dòng chữ nhỏ bấm để mở phần bên dưới. */
function Fold(props: { label: string; children: () => ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-7 max-w-full items-center gap-1 rounded-md text-[13px] text-muted hover:text-ink"
      >
        <span className="truncate">{props.label}</span>
        <span className={cx('shrink-0', open && 'rotate-180')}>
          <Icon name="chevronDown" size={14} />
        </span>
      </button>
      {open && props.children()}
    </>
  )
}

function LevelPick(props: {
  name: string
  options: readonly Level[]
  value: Level
  onChange: (level: Level) => void
}) {
  const { t } = useLocale()
  return (
    <Select<Level>
      compact
      label={props.name}
      options={props.options.map((value) => ({ value, label: t(`data.level.${value}`) }))}
      value={props.value}
      onChange={props.onChange}
    />
  )
}

/** Cột nào nhóm này không thấy hoặc chỉ được xem. Cột đầu là tên của dòng nên không ẩn được. */
function FieldLimits(props: {
  table: Table
  level: DataLevel
  held: readonly FieldLimit[]
  onChange: (fieldId: string, level: Level) => void
}) {
  const { table, level, held } = props
  return (
    <ul className="border-line border-l-2 pl-3">
      {table.fields.map(({ id, name }, index) => {
        const options = (['none', 'read', 'edit'] as const).filter(
          (item) => !(item === 'none' && index === 0) && !(item === 'edit' && level === 'read'),
        )
        const own = held.find(({ fieldId }) => fieldId === id)?.level
        return (
          <li key={id} className="flex min-h-12 items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
            {options.length > 1 ? (
              <LevelPick
                name={name}
                options={options}
                value={own ?? level}
                onChange={(next) => props.onChange(id, next)}
              />
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

function TableScope(props: {
  baseId: string
  group: Shared
  table: Table
  onSave: (task: Promise<BaseSharing>) => void
}) {
  const { t } = useLocale()
  const { baseId, group, table, onSave } = props
  const { limits, rules } = group
  const base = group.level ?? 'read'
  const level: Level = limits.tables.find(({ tableId }) => tableId === table.id)?.level ?? base
  const mine = new Set(table.fields.map(({ id }) => id))
  const held = limits.fields.filter(({ fieldId }) => mine.has(fieldId))
  const save = (change: Partial<GroupLimits>) =>
    onSave(dataApi.setGroupLimits(baseId, group.id, { ...limits, ...change }))
  // Chọn đúng mức chung thì bỏ mức riêng, để sau này đổi mức chung là bảng này đổi theo.
  const setLevel = (next: Level) =>
    save({
      tables: [
        ...limits.tables.filter(({ tableId }) => tableId !== table.id),
        ...(next === base ? [] : [{ tableId: table.id, level: next }]),
      ],
    })
  const setField = (fieldId: string, next: Level) =>
    save({
      fields: [
        ...limits.fields.filter((item) => item.fieldId !== fieldId),
        ...(next === 'edit' || next === level ? [] : [{ fieldId, level: next }]),
      ],
    })
  return (
    <li className="border-line border-t py-1 first:border-t-0">
      <div className="flex min-h-11 items-center gap-2">
        <span className="min-w-0 flex-1 truncate font-medium text-sm">{table.name}</span>
        <LevelPick
          name={table.name}
          options={['none', 'read', 'edit']}
          value={level}
          onChange={setLevel}
        />
      </div>
      {level !== 'none' && (
        <>
          <RowRulePick
            table={table}
            rule={rules.find(({ tableId }) => tableId === table.id)}
            onChange={(rule) => {
              const others = rules.filter(({ tableId }) => tableId !== table.id)
              onSave(dataApi.setRowRules(baseId, group.id, rule ? [...others, rule] : others))
            }}
          />
          <Fold
            label={
              held.length > 0
                ? t('data.scope.fieldsHeld', { count: held.length })
                : t('data.scope.fields')
            }
          >
            {() => <FieldLimits table={table} level={level} held={held} onChange={setField} />}
          </Fold>
        </>
      )}
    </li>
  )
}

/** Có bảng nào nhóm này bị giới hạn mà nhóm mặc định, tức mọi người, lại không bị. */
const isUseless = (group: Shared, everyone: Shared | undefined, tables: readonly Table[]) =>
  Boolean(everyone?.level) &&
  everyone !== group &&
  tables.some((table) => limitedIn(group, table) && everyone && !limitedIn(everyone, table))

const limitedIn = ({ level, limits, rules }: Shared, { id, fields }: Table) =>
  rules.some(({ tableId }) => tableId === id) ||
  limits.tables.some(
    (item) => item.tableId === id && (item.level === 'none' || level === 'edit'),
  ) ||
  limits.fields.some(({ fieldId }) => fields.some((field) => field.id === fieldId))

/** Nhóm này được gì ở từng bảng: mức xem sửa, những dòng nào, những cột nào. Đổi là lưu ngay. */
export function GroupScope(props: {
  baseId: string
  group: Shared
  tables: readonly Table[]
  sharing: BaseSharing
  onSaved: (sharing: BaseSharing) => void
}) {
  const { t } = useLocale()
  const { baseId, group, tables, sharing, onSaved } = props
  const everyone = sharing.groups.find(({ isDefault }) => isDefault)
  const names = tables.filter((table) => limitedIn(group, table)).map(({ name }) => name)
  const save = (task: Promise<BaseSharing>) =>
    task.then(onSaved, (error) => toast(describeError(t, error)))
  return (
    <div className="-mt-1 mb-2">
      <Fold
        label={
          names.length > 0
            ? t('data.scope.some', { tables: names.join(', ') })
            : t('data.scope.whole')
        }
      >
        {() => (
          <ul className="mt-1 border-line border-l-2 pl-3">
            {tables.map((table) => (
              <TableScope
                key={table.id}
                baseId={baseId}
                group={group}
                table={table}
                onSave={save}
              />
            ))}
          </ul>
        )}
      </Fold>
      {isUseless(group, everyone, tables) && (
        <p className="text-[13px] text-danger">{t('data.rows.useless')}</p>
      )}
    </div>
  )
}
