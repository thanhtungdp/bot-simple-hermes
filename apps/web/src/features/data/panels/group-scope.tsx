import { dataApi } from '@simple/chat-core'
import type { BaseSharing, DataLevel, GroupLimits, Table } from '@simple/contracts'
import { cx, Icon, Select } from '@simple/ui-web'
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

export function LevelPick(props: {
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

/** Mức thật của một nhóm ở một bảng: mức riêng nếu có, không thì theo mức chung của bộ. */
export const levelAt = ({ level, limits }: Shared, tableId: string): Level =>
  level ? (limits.tables.find((item) => item.tableId === tableId)?.level ?? level) : 'none'

/** Những dòng, những cột một nhóm thấy ở một bảng mà nhóm vào được. */
export function TableReach(props: {
  baseId: string
  group: Shared
  table: Table
  level: DataLevel
  onSave: (task: Promise<BaseSharing>) => void
}) {
  const { t } = useLocale()
  const { baseId, group, table, level, onSave } = props
  const { limits, rules } = group
  const mine = new Set(table.fields.map(({ id }) => id))
  const held = limits.fields.filter(({ fieldId }) => mine.has(fieldId))
  const setField = (fieldId: string, next: Level) => {
    const fields = [
      ...limits.fields.filter((item) => item.fieldId !== fieldId),
      ...(next === 'edit' || next === level ? [] : [{ fieldId, level: next }]),
    ]
    onSave(dataApi.setGroupLimits(baseId, group.id, { ...limits, fields }))
  }
  return (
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
  )
}

function TableScope(props: {
  baseId: string
  group: Shared
  table: Table
  onSave: (task: Promise<BaseSharing>) => void
}) {
  const { baseId, group, table, onSave } = props
  const level = levelAt(group, table.id)
  return (
    <li className="border-line border-t py-1 first:border-t-0">
      <div className="flex min-h-11 items-center gap-2">
        <span className="min-w-0 flex-1 truncate font-medium text-sm">{table.name}</span>
        <LevelPick
          name={table.name}
          options={['none', 'read', 'edit']}
          value={level}
          onChange={(next) =>
            onSave(dataApi.share(baseId, { groupId: group.id, tableId: table.id, level: next }))
          }
        />
      </div>
      {level !== 'none' && <TableReach {...props} level={level} />}
    </li>
  )
}

/** Có bảng nào nhóm này bị giới hạn mà nhóm mặc định, tức mọi người, lại không bị. */
export const isUseless = (group: Shared, everyone: Shared | undefined, tables: readonly Table[]) =>
  Boolean(everyone?.level) &&
  everyone !== group &&
  tables.some((table) => limitedIn(group, table) && everyone && !limitedIn(everyone, table))

const limitedIn = (group: Shared, { id, fields }: Table) =>
  levelAt(group, id) === 'none' ||
  (group.level === 'edit' && levelAt(group, id) === 'read') ||
  group.rules.some(({ tableId }) => tableId === id) ||
  group.limits.fields.some(({ fieldId }) => fields.some((field) => field.id === fieldId))

/** Nhóm này được gì ở từng bảng: mức xem sửa, những dòng nào, những cột nào. Đổi là lưu ngay. */
export function GroupScope(props: {
  baseId: string
  group: Shared
  tables: readonly Table[]
  sharing: BaseSharing
  onSave: (task: Promise<BaseSharing>) => void
}) {
  const { t } = useLocale()
  const { baseId, group, tables, sharing, onSave } = props
  const everyone = sharing.groups.find(({ isDefault }) => isDefault)
  const namesOf = (list: readonly Table[]) => list.map(({ name }) => name).join(', ')
  // Chỉ được vài bảng thì kể tên các bảng được thấy, còn lại thì kể tên bảng có giới hạn.
  const open = namesOf(tables.filter(({ id }) => levelAt(group, id) !== 'none'))
  const limited = namesOf(tables.filter((table) => limitedIn(group, table)))
  const label =
    group.level === 'none'
      ? open || t('data.pickTables')
      : limited
        ? t('data.scope.some', { tables: limited })
        : t('data.scope.whole')
  return (
    <div className="-mt-1 mb-2">
      <Fold label={label}>
        {() => (
          <ul className="mt-1 border-line border-l-2 pl-3">
            {tables.map((table) => (
              <TableScope
                key={table.id}
                baseId={baseId}
                group={group}
                table={table}
                onSave={onSave}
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
