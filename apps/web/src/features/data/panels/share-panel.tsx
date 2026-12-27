import { dataApi, describeError } from '@simple/chat-core'
import type { Base, BaseSharing, Share, Table } from '@simple/contracts'
import { Icon, IconButton, PopupButton, Select, Spinner } from '@simple/ui-web'
import { type ReactNode, useEffect, useState } from 'react'
import { useChat } from '../../../app/chat-provider'
import { useLocale } from '../../../app/locale'
import { useMe } from '../../../app/session'
import { PersonChip } from '../person-chip'
import { PickList } from '../pick-list'
import { useSharing } from '../use-sharing'
import { GroupScope, isUseless, LevelPick, levelAt, TableReach } from './group-scope'
import { Panel } from './panel'
import { ShareBots } from './share-bots'

type Shared = BaseSharing['groups'][number]

/** Tên nhóm hoặc người, kèm hình để phân biệt. */
export function SharedName({ entry }: { entry: Pick<Shared, 'name' | 'isDefault' | 'personId'> }) {
  const { t } = useLocale()
  if (entry.personId) return <PersonChip id={entry.personId} />
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="grid size-6 shrink-0 place-items-center text-muted">
        <Icon name="users" size={20} />
      </span>
      <span className="truncate">{entry.isDefault ? t('groups.default') : entry.name}</span>
    </span>
  )
}

/** Dấu cộng ở dòng tiêu đề: tìm người hoặc nhóm rồi chọn. */
function AddShare(props: {
  groups: readonly Shared[]
  isShared: (group: Shared) => boolean
  onAdd: (who: Pick<Share, 'groupId' | 'userId'>) => void
}) {
  const { t } = useLocale()
  const me = useMe()
  const people = useChat((state) => state.people)
  const { groups, isShared, onAdd } = props
  const shared = new Set(groups.filter(isShared).map(({ id, personId }) => personId ?? id))
  const items = [
    ...groups
      .filter(({ id, isDefault, personId }) => !isDefault && !personId && !shared.has(id))
      .map((group) => ({ id: group.id, label: group.name, view: <SharedName entry={group} /> })),
    ...Object.values(people)
      .filter(({ id }) => id !== me.id && !shared.has(id))
      .map(({ id, name }) => ({ id, label: name, view: <PersonChip id={id} /> })),
  ]
  return (
    <PopupButton
      label={t('data.shareAdd')}
      align="end"
      trigger={<IconButton icon="plus" label={t('data.shareAdd')} className="text-accent" />}
    >
      {(close) => (
        <PickList
          label={t('data.shareAdd')}
          items={items}
          selected={[]}
          onPick={(id) => {
            close()
            onAdd(groups.some((group) => group.id === id) ? { groupId: id } : { userId: id })
          }}
        />
      )}
    </PopupButton>
  )
}

function Row({ entry, children }: { entry: Shared; children: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center gap-3">
      <span className="min-w-0 flex-1">
        <SharedName entry={entry} />
      </span>
      {children}
    </div>
  )
}

/** Mức ở cả bộ. `some` là chỉ thấy vài bảng được chọn. */
function BaseEntry(props: {
  base: Base
  entry: Shared
  tables: readonly Table[] | undefined
  sharing: BaseSharing
  onSave: (task: Promise<BaseSharing>) => void
}) {
  const { t } = useLocale()
  const { base, entry, tables, sharing, onSave } = props
  const { id, name, level } = entry
  const options = ['none', 'some', 'read', 'edit'] as const
  return (
    <li>
      <Row entry={entry}>
        <Select<Share['level']>
          compact
          label={name}
          options={options.map((value) => ({ value, label: t(`data.level.${value}`) }))}
          value={level === 'none' ? 'some' : (level ?? 'none')}
          onChange={(next) => onSave(dataApi.share(base.id, { groupId: id, level: next }))}
        />
      </Row>
      {level && tables && (
        <GroupScope
          baseId={base.id}
          group={entry}
          tables={tables}
          sharing={sharing}
          onSave={onSave}
        />
      )}
    </li>
  )
}

function TableEntry(props: {
  table: Table
  entry: Shared
  sharing: BaseSharing
  onSave: (task: Promise<BaseSharing>) => void
}) {
  const { t } = useLocale()
  const { table, entry, sharing, onSave } = props
  const { baseId } = table
  const level = levelAt(entry, table.id)
  const everyone = sharing.groups.find(({ isDefault }) => isDefault)
  return (
    <li className="py-0.5">
      <Row entry={entry}>
        <LevelPick
          name={entry.name}
          options={['none', 'read', 'edit']}
          value={level}
          onChange={(next) =>
            onSave(dataApi.share(baseId, { groupId: entry.id, tableId: table.id, level: next }))
          }
        />
      </Row>
      {level !== 'none' && (
        <div className="mb-2 pl-8">
          <TableReach baseId={baseId} group={entry} table={table} level={level} onSave={onSave} />
          {isUseless(entry, everyone, [table]) && (
            <p className="text-[13px] text-danger">{t('data.rows.useless')}</p>
          )}
        </div>
      )}
    </li>
  )
}

/** Ai dùng được một bộ dữ liệu, hoặc riêng một bảng trong bộ. Đổi là lưu ngay. */
export function SharePanel(props: { base: Base; table?: Table; onClose: () => void }) {
  const { t } = useLocale()
  const { base, table, onClose } = props
  const { sharing, error, save } = useSharing(base.id)
  const ids = base.tables.map(({ id }) => id).join()
  const [tables, setTables] = useState<Table[]>()
  useEffect(() => {
    if (table) return
    const wanted = ids ? ids.split(',') : []
    Promise.all(wanted.map(dataApi.table)).then(setTables, () => setTables(undefined))
  }, [table, ids])
  const isShared = (group: Shared) =>
    table ? levelAt(group, table.id) !== 'none' : group.level !== null
  const target = table ? { tableId: table.id } : {}
  return (
    <Panel
      over={!table}
      title={t('data.shareName', { name: table?.name ?? base.name })}
      onClose={onClose}
    >
      {error !== undefined && <p className="text-danger">{describeError(t, error)}</p>}
      {!sharing && error === undefined && <Spinner />}
      {sharing && (
        <section>
          <div className="flex items-center gap-2">
            <h3 className="flex-1 font-semibold">{t('data.whoGroups')}</h3>
            <AddShare
              groups={sharing.groups}
              isShared={isShared}
              onAdd={(who) => save(dataApi.share(base.id, { ...who, ...target, level: 'read' }))}
            />
          </div>
          <p className="mb-1 text-[13px] text-muted">{t('data.whoGroupsHint')}</p>
          <ul>
            {sharing.groups
              .filter((group) => group.isDefault || isShared(group))
              .map((entry) =>
                table ? (
                  <TableEntry
                    key={entry.id}
                    table={table}
                    entry={entry}
                    sharing={sharing}
                    onSave={save}
                  />
                ) : (
                  <BaseEntry
                    key={entry.id}
                    base={base}
                    entry={entry}
                    tables={tables}
                    sharing={sharing}
                    onSave={save}
                  />
                ),
              )}
          </ul>
        </section>
      )}
      {sharing && !table && (
        <ShareBots baseId={base.id} sharing={sharing} tables={tables} onSave={save} />
      )}
    </Panel>
  )
}
