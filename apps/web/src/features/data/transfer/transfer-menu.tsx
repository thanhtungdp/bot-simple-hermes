import { dataApi, type ExportQuery } from '@simple/chat-core'
import type { Table } from '@simple/contracts'
import { Icon, PopupButton, PopupItem, toast } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { useMe } from '../../../app/session'
import { ToolButton } from '../toolbar/tool-button'

const EXCEL_ROWS = 1_048_575

/** Nhập từ file và tải bảng về. File tải về đúng những gì đang lọc, sắp xếp và hiện cột. */
export function TransferMenu(props: {
  table: Table
  query: () => ExportQuery
  count: number | null
  onImport: (() => void) | undefined
  onForms: (() => void) | undefined
}) {
  const { t } = useLocale()
  const { table, query, count, onImport, onForms } = props
  const exports = useMe().permissions.includes('data.export') && table.sensitivity !== 'secret'
  const save = (as: 'xlsx' | 'csv') => {
    if (as === 'xlsx' && count !== null && count > EXCEL_ROWS) return toast(t('data.exportTooMany'))
    const link = document.createElement('a')
    link.href = dataApi.exportPath(table.id, as, query())
    link.download = ''
    link.click()
    const some = table.fields.some(({ sensitivity }) => sensitivity === 'secret')
    toast(t(some ? 'data.exportingPart' : 'data.exporting'))
  }
  if (!exports && !onImport && !onForms) return null
  const label = t(exports ? 'data.transfer' : 'data.import')
  return (
    <PopupButton
      label={label}
      align="end"
      className="w-64"
      trigger={<ToolButton bare icon="download" label={label} />}
    >
      {(close) => {
        const act = (run: () => void) => () => {
          close()
          run()
        }
        return (
          <>
            {onImport && (
              <PopupItem leading={<Icon name="upload" size={20} />} onClick={act(onImport)}>
                {t('data.import')}
              </PopupItem>
            )}
            {onForms && (
              <PopupItem leading={<Icon name="checklist" size={20} />} onClick={act(onForms)}>
                {t('form.title')}
              </PopupItem>
            )}
            {exports && (
              <>
                <PopupItem
                  leading={<Icon name="table" size={20} />}
                  onClick={act(() => save('xlsx'))}
                >
                  {t('data.exportExcel')}
                </PopupItem>
                <PopupItem
                  leading={<Icon name="file" size={20} />}
                  onClick={act(() => save('csv'))}
                >
                  {t('data.exportCsv')}
                </PopupItem>
              </>
            )}
          </>
        )
      }}
    </PopupButton>
  )
}
