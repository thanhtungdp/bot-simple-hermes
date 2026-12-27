import { dataApi, describeError } from '@simple/chat-core'
import type { Table, View, ViewConfig } from '@simple/contracts'
import {
  type ContextItems,
  cx,
  type HoldAction,
  Icon,
  IconButton,
  Popup,
  PopupButton,
  PopupItem,
  toast,
  useContextMenu,
} from '@simple/ui-web'
import { type FormEvent, useRef, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { copyText } from '../../../lib/copy'
import { isBuildable, useCanBuild, useCanShare, useDataStore } from '../use-data'
import { ViewIcon } from '../view-icon'
import { AudiencePick } from './audience-pick'
import { NewViewDialog } from './new-view-dialog'
import { useIsNarrow } from './tight'

function NameForm(props: { label: string; value: string; onSave: (name: string) => void }) {
  const { t } = useLocale()
  const [name, setName] = useState(props.value)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (name.trim()) props.onSave(name.trim())
  }
  return (
    <form onSubmit={submit} className="flex items-center gap-2 p-1.5">
      <input
        aria-label={props.label}
        placeholder={props.label}
        value={name}
        maxLength={80}
        onChange={(event) => setName(event.target.value)}
        className="h-10 min-w-0 flex-1 rounded-xl bg-secondary px-3 outline-none"
      />
      <button type="submit" className="h-10 px-3 font-semibold text-accent">
        {t('common.save')}
      </button>
    </form>
  )
}

function LimitedMark() {
  const { t } = useLocale()
  return (
    <span
      role="img"
      aria-label={t('data.audienceMark')}
      title={t('data.audienceMark')}
      className="text-muted"
    >
      <Icon name="eye" size={16} />
    </span>
  )
}

/** Khung hẹp như điện thoại chỉ hiện cách xem đang mở, bấm vào thì thấy hết. */
function ViewPicker(props: {
  views: readonly View[]
  view: View
  onPick: (id: string) => void
  onMore: (id: string) => void
  /** Trống khi không được thêm. */
  onAdd: (() => void) | undefined
}) {
  const { t } = useLocale()
  const { views, view, onPick, onMore, onAdd } = props
  return (
    <PopupButton
      label={t('data.views')}
      className="w-72"
      trigger={
        <button
          type="button"
          className="flex h-10 min-w-0 items-center gap-2 rounded-xl row-selected px-3 font-semibold"
        >
          <ViewIcon type={view.type} />
          <span className="truncate">{view.name}</span>
          <Icon name="chevronDown" size={16} />
        </button>
      }
    >
      {(close) => (
        <>
          {views.map((item) => (
            <div key={item.id} className="flex items-center">
              <div className={cx('min-w-0 flex-1', item.id === view.id && 'font-semibold')}>
                <PopupItem
                  leading={<ViewIcon type={item.type} />}
                  onClick={() => {
                    close()
                    onPick(item.id)
                  }}
                >
                  {item.name}
                </PopupItem>
              </div>
              {item.id === view.id && (
                <span className="text-accent">
                  <Icon name="check" size={18} />
                </span>
              )}
              <IconButton
                icon="more"
                label={t('data.moreFor', { name: item.name })}
                onClick={() => {
                  close()
                  onMore(item.id)
                }}
                className="size-10 text-muted"
              />
            </div>
          ))}
          {onAdd && (
            <PopupItem
              leading={<Icon name="plus" size={18} />}
              onClick={() => {
                close()
                onAdd()
              }}
            >
              {t('data.newView')}
            </PopupItem>
          )}
        </>
      )}
    </PopupButton>
  )
}

/** Các cách xem đã lưu. Bấm vào cách xem đang mở, hoặc bấm chuột phải, để đổi tên hay xóa. */
export function ViewTabs(props: {
  table: Table
  view: View
  config: ViewConfig
  onPick: (id: string) => void
}) {
  const { t } = useLocale()
  const store = useDataStore()
  const { table, view, config, onPick } = props
  const [adding, setAdding] = useState(false)
  const [renaming, setRenaming] = useState<View>()
  const [showing, setShowing] = useState<View>()
  const bar = useRef<HTMLDivElement>(null)
  const compact = useIsNarrow()
  const editable = table.level === 'edit'
  const builds = useCanBuild() && isBuildable(table)
  const shares = useCanShare(table.baseId)
  const tabOf = (id: string) => bar.current?.querySelector(`[data-view="${id}"]`) ?? bar.current
  const run = async (task: () => Promise<void>) => {
    try {
      await task()
      await store.refreshTable(table.id)
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  const duplicate = (item: View) =>
    run(async () => {
      const made = await dataApi.createView(table.id, {
        name: t('data.copyOf', { name: item.name }).slice(0, 80),
        type: item.type,
        config: item.id === view.id ? config : item.config,
      })
      await store.refreshTable(table.id)
      onPick(made.id)
    })
  const remove = (item: View) =>
    run(async () => {
      await dataApi.deleteView(item.id)
      if (item.id === view.id) onPick(table.views.find(({ id }) => id !== item.id)?.id ?? '')
    })
  const itemsOf = (id: string | undefined): ContextItems | undefined => {
    const item = table.views.find((other) => other.id === id)
    if (!item) return undefined
    const link = `${location.origin}/data/${table.id}?v=${item.id}`
    const actions: HoldAction[] = [
      {
        icon: 'link',
        label: t('link.copy'),
        onClick: () => void copyText(t, link, t('data.linkCopied')),
      },
    ]
    // Cách xem dành riêng cho vài người thì chỉ người dựng bảng sửa được.
    const mayChange = editable && (builds || !item.limited)
    if (shares) {
      actions.push({
        icon: 'eye',
        label: t('data.audience'),
        onClick: () => setShowing(item),
      })
    }
    if (mayChange) {
      actions.unshift({
        icon: 'pencil',
        label: t('data.rename'),
        onClick: () => setRenaming(item),
      })
    }
    if (editable) {
      actions.push({
        icon: 'duplicate',
        label: t('data.duplicate'),
        onClick: () => void duplicate(item),
      })
    }
    if (mayChange && table.views.length > 1) {
      actions.push({
        icon: 'trash',
        label: t('data.deleteView'),
        danger: true,
        onClick: () => void remove(item),
      })
    }
    return { label: item.name, actions }
  }
  const { area, menu, openAt } = useContextMenu({
    moreLabel: t('common.more'),
    build: (target) => itemsOf(target.closest<HTMLElement>('[data-view]')?.dataset.view),
  })
  return (
    <div
      ref={bar}
      {...area}
      className="flex min-w-0 items-center gap-1 overflow-x-auto select-none"
    >
      {compact && (
        <ViewPicker
          views={table.views}
          view={view}
          onPick={onPick}
          onMore={(id) => openAt(bar.current, itemsOf(id))}
          onAdd={editable ? () => setAdding(true) : undefined}
        />
      )}
      {!compact &&
        table.views.map((item) => (
          <button
            key={item.id}
            type="button"
            data-view={item.id}
            aria-current={item.id === view.id}
            onClick={(event) =>
              item.id === view.id ? openAt(event.currentTarget, itemsOf(item.id)) : onPick(item.id)
            }
            className={cx(
              'flex h-10 shrink-0 items-center gap-2 rounded-xl px-3.5 text-[14px] font-semibold',
              item.id === view.id ? 'row-selected' : 'hover:bg-hover',
            )}
          >
            <ViewIcon type={item.type} />
            <span className="max-w-48 truncate">{item.name}</span>
            {builds && item.limited && <LimitedMark />}
          </button>
        ))}
      {!compact && editable && (
        <button
          type="button"
          aria-label={t('data.newView')}
          title={t('data.newView')}
          onClick={() => setAdding(true)}
          className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-hover"
        >
          <Icon name="plus" size={18} />
        </button>
      )}
      {menu}
      {renaming && (
        <Popup
          label={t('data.rename')}
          anchor={tabOf(renaming.id)}
          className="w-72"
          onClose={() => setRenaming(undefined)}
        >
          <NameForm
            label={t('data.viewName')}
            value={renaming.name}
            onSave={(name) => {
              setRenaming(undefined)
              void run(async () => void (await dataApi.updateView(renaming.id, { name })))
            }}
          />
        </Popup>
      )}
      {showing && (
        <Popup
          label={t('data.audience')}
          anchor={tabOf(showing.id)}
          onClose={() => setShowing(undefined)}
        >
          <AudiencePick baseId={table.baseId} tableId={table.id} view={showing} />
        </Popup>
      )}
      {adding && (
        <NewViewDialog
          table={table}
          config={config}
          onClose={() => setAdding(false)}
          onCreated={({ id }) => {
            setAdding(false)
            onPick(id)
          }}
        />
      )}
    </div>
  )
}
