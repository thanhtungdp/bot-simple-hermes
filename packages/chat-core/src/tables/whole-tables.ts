import type { LiveMessage, Table } from '@simple/contracts'
import type { Snapshots } from '../local-db'
import { dataApi } from './api'
import { WholeShelf } from './whole-shelf'
import { type WholeOptions, WholeTable } from './whole-table'

/** Số bảng giữ trọn trong bộ nhớ khi không còn màn hình nào xem. */
const KEPT = 8

interface Host {
  tableOf: (id: string) => Table | null | undefined
  /** Bảng có phần gắn nhãn Mật thì không giữ. */
  allowed: (id: string) => boolean
  snapshots: () => Snapshots | undefined
  refresh: (id: string) => Promise<void>
}

export class WholeTables {
  private readonly tables = new Map<string, WholeTable>()
  private options: WholeOptions | undefined

  constructor(private readonly host: Host) {}

  /** Chưa gọi thì không giữ bảng nào, mọi câu đều hỏi máy chủ. */
  enable(options: WholeOptions) {
    this.options = options
  }

  of(tableId: string): WholeTable | undefined {
    const { options, host } = this
    if (!options) return undefined
    const known = this.tables.get(tableId)
    if (known) return known
    const table = new WholeTable(tableId, {
      api: dataApi,
      options,
      shelf: new WholeShelf(tableId, host.snapshots()),
      asker: () => {
        const shown = host.tableOf(tableId)
        if (!shown || !host.allowed(tableId)) return undefined
        const { viewer, compare } = options
        return { table: shown, viewer, compare, tableOf: host.tableOf }
      },
      need: async (ids) => {
        await Promise.all(ids.filter((id) => host.tableOf(id) === undefined).map(host.refresh))
      },
    })
    this.tables.set(tableId, table)
    this.trim()
    return table
  }

  private trim() {
    const idle = [...this.tables.values()].filter((table) => !table.isUsed && table.isReady)
    for (const table of idle.slice(0, Math.max(0, idle.length - KEPT))) table.rest()
  }

  reset = (tableId: string) => this.tables.get(tableId)?.reset()

  receive = (event: LiveMessage) => {
    if (!['records', 'tables', 'resync'].includes(event.type)) return
    for (const table of this.tables.values()) {
      if (event.type !== 'records' || table.depends(event.tableId)) table.touch()
    }
  }
}
