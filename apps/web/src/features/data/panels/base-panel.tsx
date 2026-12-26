import { dataApi, describeError } from '@simple/chat-core'
import type { Base, BaseSharing, DataLevel } from '@simple/contracts'
import { Button, Select, Spinner, toast } from '@simple/ui-web'
import { type ReactNode, useEffect, useState } from 'react'
import { useChat } from '../../../app/chat-provider'
import { useLocale } from '../../../app/locale'
import { useMe } from '../../../app/session'
import { ConfirmDialog } from '../../settings/confirm-dialog'
import { DataToolsLine } from '../../settings/data-tools'
import { PersonChip } from '../person-chip'
import { useDataStore } from '../use-data'
import { NameSection } from './name-section'
import { Panel } from './panel'

type Level = DataLevel | 'none'

function LevelRow(props: {
  name: string
  children: ReactNode
  level: DataLevel | null
  onChange: (level: DataLevel | null) => void
}) {
  const { t } = useLocale()
  return (
    <div className="flex min-h-12 items-center gap-3">
      <span className="min-w-0 flex-1 truncate">{props.children}</span>
      <Select<Level>
        compact
        label={props.name}
        options={[
          { value: 'none', label: t('data.level.none') },
          { value: 'read', label: t('data.level.read') },
          { value: 'edit', label: t('data.level.edit') },
        ]}
        value={props.level ?? 'none'}
        onChange={(level) => props.onChange(level === 'none' ? null : level)}
      />
    </div>
  )
}

const granted = (list: readonly { id: string; level: DataLevel | null }[]) =>
  list.flatMap(({ id, level }) => (level ? [{ id, level }] : []))

/** Nhóm quyền và bot nào dùng được bộ dữ liệu này. Đổi là lưu ngay. */
function Sharing({ baseId }: { baseId: string }) {
  const { t } = useLocale()
  const bots = useChat((state) => state.agents)
  const managesBots = useMe().permissions.includes('agents.manage')
  const [sharing, setSharing] = useState<BaseSharing>()
  const [error, setError] = useState<unknown>()
  useEffect(() => {
    dataApi.baseAccess(baseId).then(setSharing, setError)
  }, [baseId])
  if (error) return <p className="text-danger">{describeError(t, error)}</p>
  if (!sharing) return <Spinner />
  const set = async (kind: 'groups' | 'agents', id: string, level: DataLevel | null) => {
    const next = {
      ...sharing,
      [kind]: sharing[kind].map((item) => (item.id === id ? { ...item, level } : item)),
    }
    setSharing(next)
    try {
      setSharing(await dataApi.setBaseAccess(baseId, { [kind]: granted(next[kind]) }))
    } catch (failure) {
      setSharing(sharing)
      toast(describeError(t, failure))
    }
  }
  return (
    <>
      <section>
        <h3 className="font-semibold">{t('data.whoGroups')}</h3>
        <p className="mb-1 text-[13px] text-muted">{t('data.whoGroupsHint')}</p>
        {sharing.groups.map(({ id, name, isDefault, level }) => (
          <LevelRow
            key={id}
            name={name}
            level={level}
            onChange={(next) => void set('groups', id, next)}
          >
            {isDefault ? t('groups.default') : name}
          </LevelRow>
        ))}
      </section>
      {sharing.agents.length > 0 && (
        <section>
          <h3 className="font-semibold">{t('data.whoBots')}</h3>
          <p className="mb-1 text-[13px] text-muted">{t('data.whoBotsHint')}</p>
          {sharing.agents.map(({ id, name, level }) => (
            <div key={id}>
              <LevelRow name={name} level={level} onChange={(next) => void set('agents', id, next)}>
                {bots.some((bot) => bot.id === id) ? <PersonChip id={id} /> : name}
              </LevelRow>
              {level && managesBots && <DataToolsLine agentId={id} />}
            </div>
          ))}
        </section>
      )}
    </>
  )
}

export function BasePanel(props: { base: Base; onClose: () => void; onDeleted: () => void }) {
  const { t } = useLocale()
  const store = useDataStore()
  const { base, onClose } = props
  const [deleting, setDeleting] = useState(false)
  return (
    <Panel over title={base.name} onClose={onClose}>
      <NameSection
        key={base.name}
        label={t('data.baseName')}
        name={base.name}
        onSave={async (name) => {
          await dataApi.updateBase(base.id, name)
          await store.refreshBases()
        }}
      />
      <Sharing baseId={base.id} />
      <Button variant="quiet" className="self-start text-danger" onClick={() => setDeleting(true)}>
        {t('data.deleteBase')}
      </Button>
      {deleting && (
        <ConfirmDialog
          title={`${t('data.deleteBase')}: ${base.name}`}
          body={t('data.trashHint')}
          action={t('data.deleteBase')}
          danger
          onConfirm={async () => {
            await dataApi.deleteBase(base.id)
            await store.refreshBases()
            props.onDeleted()
          }}
          onClose={() => setDeleting(false)}
        />
      )}
    </Panel>
  )
}
