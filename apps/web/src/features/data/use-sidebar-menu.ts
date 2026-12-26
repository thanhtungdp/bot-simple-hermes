import { dataApi, describeError } from '@simple/chat-core'
import { type ContextItems, type HoldAction, toast } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { copyText } from '../../lib/copy'
import type { Doomed } from './panels/delete-dialog'
import { toggleFolded } from './sidebar-store'
import { isBuildable, useCanBuild, useData, useDataStore } from './use-data'

export interface SidebarActions {
  onNewTable: (baseId: string) => void
  /** Tạo bảng mới từ file Excel, CSV. */
  onImport: (baseId: string) => void
  onBaseSettings: (baseId: string) => void
  onBaseShare: (baseId: string) => void
  onTableSettings: (tableId: string) => void
  onTableShare: (tableId: string) => void
  onDelete: (item: Doomed) => void
}

export const openTab = (path: string) => window.open(path, '_blank', 'noopener')

/** Thao tác của bộ dữ liệu và bảng trong thanh bên, dùng chung cho chuột phải và nút ba chấm. */
export function useSidebarMenu(on: SidebarActions) {
  const { t } = useLocale()
  const store = useDataStore()
  const bases = useData((state) => state.bases) ?? []
  const canBuild = useCanBuild()

  const move = async (id: string, position: number) => {
    try {
      await dataApi.updateTable(id, { position })
      await store.refreshBases()
    } catch (error) {
      toast(describeError(t, error))
    }
  }

  const baseMenu = (id: string): ContextItems | undefined => {
    const base = bases.find((item) => item.id === id)
    if (!base) return undefined
    const edits: HoldAction[] = [
      { icon: 'plus', label: t('data.addTable'), onClick: () => on.onNewTable(id) },
      { icon: 'upload', label: t('data.importTable'), onClick: () => on.onImport(id) },
      { icon: 'users', label: t('data.share'), onClick: () => on.onBaseShare(id) },
      { icon: 'tune', label: t('data.settings'), onClick: () => on.onBaseSettings(id) },
    ]
    const doom: HoldAction = {
      icon: 'trash',
      label: t('data.deleteBase'),
      danger: true,
      onClick: () => on.onDelete({ kind: 'base', id, name: base.name }),
    }
    const builds = canBuild && isBuildable(base)
    return {
      label: base.name,
      actions: [
        ...(builds ? edits : []),
        { icon: 'sort', label: t('data.fold'), onClick: () => toggleFolded(id) },
        ...(builds ? [doom] : []),
      ],
    }
  }

  const tableMenu = (id: string): ContextItems | undefined => {
    const base = bases.find(({ tables }) => tables.some((table) => table.id === id))
    const index = base?.tables.findIndex((table) => table.id === id) ?? -1
    const table = base?.tables[index]
    if (!base || !table) return undefined
    const path = `/data/${id}`
    const actions: HoldAction[] = [
      {
        icon: 'link',
        label: t('link.copy'),
        onClick: () => void copyText(t, location.origin + path, t('data.linkCopied')),
      },
      { icon: 'openTab', label: t('data.openTab'), onClick: () => openTab(path) },
    ]
    if (canBuild && isBuildable(base)) {
      actions.push({ icon: 'users', label: t('data.share'), onClick: () => on.onTableShare(id) })
      actions.push({
        icon: 'tune',
        label: t('data.tableSettings'),
        onClick: () => on.onTableSettings(id),
      })
      if (index > 0) {
        actions.push({
          icon: 'chevronUp',
          label: t('data.up'),
          onClick: () => void move(id, index - 1),
        })
      }
      if (index < base.tables.length - 1) {
        actions.push({
          icon: 'chevronDown',
          label: t('data.down'),
          onClick: () => void move(id, index + 1),
        })
      }
      actions.push({
        icon: 'trash',
        label: t('data.deleteTable'),
        danger: true,
        onClick: () => on.onDelete({ kind: 'table', id, name: table.name }),
      })
    }
    return { label: table.name, actions }
  }
  return { baseMenu, tableMenu }
}
