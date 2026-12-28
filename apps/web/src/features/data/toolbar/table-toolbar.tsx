import type { Table, View, ViewConfig } from '@simple/contracts'
import { Icon, IconButton } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../../app/locale'
import { DisplayMenu } from './display-menu'
import { FilterMenu } from './filter-menu'
import { GroupMenu } from './group-menu'
import { SortMenu } from './sort-menu'
import { useIsTight } from './tight'
import { ViewTabs } from './view-tabs'

function SearchBox(props: { value: string; onChange: (text: string) => void; wide?: boolean }) {
  const { t } = useLocale()
  return (
    <label
      className={`flex h-10 items-center gap-2 rounded-xl border-[1.5px] border-field-line px-3 text-muted focus-within:border-accent ${props.wide ? 'min-w-0 flex-1' : 'ml-2 w-48'}`}
    >
      <Icon name="search" size={18} />
      <input
        type="search"
        // biome-ignore lint/a11y/noAutofocus: người dùng vừa bấm nút tìm
        autoFocus={props.wide}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        placeholder={t('data.search')}
        aria-label={t('data.search')}
        className="min-w-0 flex-1 bg-transparent text-ink outline-none"
      />
    </label>
  )
}

/** Kiểu xem, lọc, sắp xếp, hiển thị và ô tìm. Luôn nằm một hàng, khung hẹp thì chỉ còn icon. */
export function TableToolbar(props: {
  table: Table
  view: View
  config: ViewConfig
  onConfig: (part: Partial<ViewConfig>) => void
  onFoldAll: (all: boolean) => void
  onView: (id: string) => void
  search: string
  onSearch: (text: string) => void
}) {
  const { t } = useLocale()
  const { table, view, config, onConfig, search, onSearch } = props
  const compact = useIsTight()
  const [searching, setSearching] = useState(false)
  if (compact && searching) {
    return (
      <div className="flex items-center gap-1 pr-1.5 pb-2 pl-3 min-[600px]:pl-5">
        <SearchBox wide value={search} onChange={onSearch} />
        <IconButton
          icon="close"
          label={t('common.close')}
          onClick={() => {
            onSearch('')
            setSearching(false)
          }}
          className="text-muted"
        />
      </div>
    )
  }
  const menus = (
    <>
      <FilterMenu
        fields={table.fields}
        filter={config.filter}
        onChange={(filter) => onConfig({ filter })}
      />
      <SortMenu
        fields={table.fields}
        sorts={config.sorts}
        onChange={(sorts) => onConfig({ sorts })}
      />
      {view.type === 'grid' && (
        <GroupMenu
          fields={table.fields}
          groups={config.groups ?? []}
          onChange={(groups) => onConfig({ groups })}
          onFoldAll={props.onFoldAll}
        />
      )}
      <DisplayMenu view={view} fields={table.fields} config={config} onChange={onConfig} />
    </>
  )
  const views = <ViewTabs table={table} view={view} config={config} onPick={props.onView} />
  if (compact) {
    return (
      <div className="flex items-center gap-1 px-3 pb-2 min-[600px]:pl-5">
        <div className="min-w-0 flex-1">{views}</div>
        {menus}
        <IconButton
          icon="search"
          label={t('data.search')}
          onClick={() => setSearching(true)}
          className="size-10 text-ink"
        />
      </div>
    )
  }
  return (
    <div className="flex items-center gap-3 px-5 pb-2">
      <div className="min-w-0 flex-1">{views}</div>
      <div className="flex shrink-0 items-center">
        {menus}
        <SearchBox value={search} onChange={onSearch} />
      </div>
    </div>
  )
}
