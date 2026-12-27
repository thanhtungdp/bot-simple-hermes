import type {
  Automation,
  AutomationRun,
  AutoNumber,
  Base,
  BaseAccess,
  BaseSharing,
  CellInput,
  Conversation,
  Currency,
  Field,
  FieldType,
  FileInfo,
  FormulaChecked,
  FormulaColumn,
  GroupLimits,
  Look,
  Message,
  NewAutomation,
  NewChoice,
  NewField,
  NewWidget,
  Period,
  RecordChange,
  RecordExport,
  RecordGroups,
  RecordGroupsQuery,
  RecordImported,
  RecordPage,
  RecordPlaces,
  RecordPlacesQuery,
  RecordQuery,
  RecordSummary,
  RecordSummaryQuery,
  RelatedGroup,
  RowRule,
  Share,
  Table,
  TableLabels,
  TableRecord,
  TemplateInfo,
  TrashItem,
  View,
  ViewConfig,
  ViewType,
  WholePage,
  WholeQuery,
  Widget,
  WidgetChange,
  WidgetData,
} from '@simple/contracts'
import { request, upload } from '../api'
import type { FileSource } from '../transport'

type List<T> = { items: T[] }
export interface RecordWrite {
  id: string
  fields: Record<string, CellInput>
}
export type ExportQuery = Partial<Omit<RecordExport, 'tableId' | 'as'>>
export interface FieldChange {
  name?: string
  type?: FieldType
  choices?: NewChoice[]
  due?: boolean
  auto?: AutoNumber
  currency?: Currency | null
  formula?: string
  position?: number
  acceptLoss?: boolean
}

/** Ai thấy một cách xem. */
export type ViewAudience = Pick<View, 'limited' | 'groupIds' | 'userIds'>

export const dataApi = {
  bases: () => request<List<Base>>('GET', '/v1/bases'),
  createBase: (name: string) => request<Base>('POST', '/v1/bases', { name }),
  updateBase: (id: string, change: { name?: string; look?: Look | null }) =>
    request<Base>('PATCH', `/v1/bases/${id}`, change),
  deleteBase: (id: string) => request('DELETE', `/v1/bases/${id}`),
  baseAccess: (id: string) => request<BaseSharing>('GET', `/v1/bases/${id}/access`),
  setBaseAccess: (id: string, access: Partial<BaseAccess>) =>
    request<BaseSharing>('PATCH', `/v1/bases/${id}/access`, access),
  /** Chia sẻ cả bộ hoặc một bảng cho một nhóm hay một người. */
  share: (id: string, body: Share) => request<BaseSharing>('POST', `/v1/bases/${id}/share`, body),
  setRowRules: (id: string, groupId: string, rules: readonly RowRule[]) =>
    request<BaseSharing>('PATCH', `/v1/bases/${id}/groups/${groupId}/rules`, { rules }),
  setGroupLimits: (id: string, groupId: string, limits: GroupLimits) =>
    request<BaseSharing>('PATCH', `/v1/bases/${id}/groups/${groupId}/limits`, limits),

  table: (id: string) => request<Table>('GET', `/v1/tables/${id}`),
  createTable: (baseId: string, body: { name: string; fields?: NewField[]; viewName: string }) =>
    request<Table>('POST', `/v1/bases/${baseId}/tables`, body),
  updateTable: (id: string, change: { name?: string; look?: Look | null; position?: number }) =>
    request<Table>('PATCH', `/v1/tables/${id}`, change),
  setLabels: (id: string, labels: TableLabels) =>
    request<Table>('PATCH', `/v1/tables/${id}/labels`, labels),
  deleteTable: (id: string) => request('DELETE', `/v1/tables/${id}`),

  /** Tải file lên bảng. Đưa file trả về vào ô thì mới được giữ lại. */
  uploadFile: (
    tableId: string,
    file: { name: string; mime: string },
    body: FileSource,
    onProgress: (part: number) => void = () => {},
  ): Promise<FileInfo> =>
    upload(
      `/v1/tables/${tableId}/files?name=${encodeURIComponent(file.name)}`,
      body,
      file.mime,
      onProgress,
    ),

  createField: (tableId: string, field: NewField) =>
    request<Field>('POST', `/v1/tables/${tableId}/fields`, field),
  updateField: (id: string, change: FieldChange) =>
    request<Field>('PATCH', `/v1/fields/${id}`, change),
  deleteField: (id: string) => request('DELETE', `/v1/fields/${id}`),

  checkFormula: (tableId: string, body: { text: string; fieldId?: string }) =>
    request<FormulaChecked>('POST', `/v1/tables/${tableId}/formula/check`, body),
  formulaColumns: (tableId: string, fieldId?: string) =>
    request<List<FormulaColumn>>(
      'GET',
      `/v1/tables/${tableId}/formula/columns${fieldId ? `?fieldId=${fieldId}` : ''}`,
    ),

  createView: (
    tableId: string,
    view: { name: string; type?: ViewType; config: Partial<ViewConfig> },
  ) => request<View>('POST', `/v1/tables/${tableId}/views`, view),
  updateView: (id: string, change: { name?: string; config?: Partial<ViewConfig> }) =>
    request<View>('PATCH', `/v1/views/${id}`, change),
  setAudience: (id: string, audience: ViewAudience) =>
    request<View>('PATCH', `/v1/views/${id}/audience`, audience),
  deleteView: (id: string) => request('DELETE', `/v1/views/${id}`),

  automations: (tableId: string) =>
    request<List<Automation>>('GET', `/v1/tables/${tableId}/automations`),
  createAutomation: (tableId: string, body: NewAutomation) =>
    request<Automation>('POST', `/v1/tables/${tableId}/automations`, body),
  updateAutomation: (id: string, change: Partial<NewAutomation> & { enabled?: boolean }) =>
    request<Automation>('PATCH', `/v1/automations/${id}`, change),
  deleteAutomation: (id: string) => request('DELETE', `/v1/automations/${id}`),
  testAutomation: (id: string) => request('POST', `/v1/automations/${id}/test`, {}),
  automationRuns: (id: string) =>
    request<List<AutomationRun>>('GET', `/v1/automations/${id}/runs?limit=20`),

  widgets: (baseId: string) => request<List<Widget>>('GET', `/v1/bases/${baseId}/widgets`),
  suggestWidgets: (baseId: string, locale: string) =>
    request<List<Widget>>('POST', `/v1/bases/${baseId}/widgets/suggest`, { locale }),
  createWidget: (baseId: string, widget: NewWidget) =>
    request<Widget>('POST', `/v1/bases/${baseId}/widgets`, widget),
  updateWidget: (id: string, change: WidgetChange & { position?: number }) =>
    request<Widget>('PATCH', `/v1/widgets/${id}`, change),
  deleteWidget: (id: string) => request('DELETE', `/v1/widgets/${id}`),
  widgetData: (id: string, when: { period: Period; today: string }) =>
    request<WidgetData>('POST', `/v1/widgets/${id}/data`, when, 60_000),
  previewWidget: (baseId: string, body: { widget: NewWidget; period: Period; today: string }) =>
    request<WidgetData>('POST', `/v1/bases/${baseId}/widgets/preview`, body, 60_000),

  query: ({ tableId, ...body }: RecordQuery) =>
    request<RecordPage>('POST', `/v1/tables/${tableId}/query`, body),
  /** Cả bảng nhỏ, hoặc chỉ phần đã đổi khi có `since`. */
  whole: (tableId: string, query: Omit<WholeQuery, 'tableId'>) =>
    request<WholePage>('POST', `/v1/tables/${tableId}/whole`, query),
  summary: ({ tableId, ...body }: RecordSummaryQuery) =>
    request<RecordSummary>('POST', `/v1/tables/${tableId}/summary`, body),
  groups: ({ tableId, ...body }: RecordGroupsQuery) =>
    request<RecordGroups>('POST', `/v1/tables/${tableId}/groups`, body),
  places: ({ tableId, ...body }: RecordPlacesQuery) =>
    request<RecordPlaces>('POST', `/v1/tables/${tableId}/places`, body),
  resolveMapLink: (link: string) =>
    request<{ location: string | null }>('POST', '/v1/places/resolve', { link }),
  record: (tableId: string, id: string) =>
    request<TableRecord>('GET', `/v1/tables/${tableId}/records/${id}`),
  history: (tableId: string, id: string, before?: string) =>
    request<List<RecordChange>>(
      'GET',
      `/v1/tables/${tableId}/records/${id}/history${before ? `?before=${before}` : ''}`,
    ),
  /** Những bình luận mới nhất, và tổng số. */
  comments: (tableId: string, id: string, limit: number) =>
    request<{ items: Message[]; count: number }>(
      'GET',
      `/v1/tables/${tableId}/records/${id}/comments?limit=${limit}`,
    ),
  openComments: (tableId: string, id: string) =>
    request<Conversation>('POST', `/v1/tables/${tableId}/records/${id}/comments/open`, {}),
  templates: (locale: string) =>
    request<List<TemplateInfo>>('GET', `/v1/data-templates?locale=${locale}`),
  applyTemplate: (id: string, body: { name?: string; locale: string; samples: boolean }) =>
    request<Base>('POST', `/v1/data-templates/${id}/apply`, body, 60_000),
  related: (tableId: string, id: string) =>
    request<{ groups: RelatedGroup[] }>('GET', `/v1/tables/${tableId}/records/${id}/related`),
  createRecords: (tableId: string, records: RecordWrite['fields'][]) =>
    request<List<TableRecord>>('POST', `/v1/tables/${tableId}/records`, { records }),
  updateRecords: (tableId: string, records: RecordWrite[]) =>
    request<List<TableRecord>>('PATCH', `/v1/tables/${tableId}/records`, { records }),
  deleteRecords: (tableId: string, ids: string[]) =>
    request<{ ids: string[] }>('POST', `/v1/tables/${tableId}/records/delete`, { ids }),
  restoreRecords: (tableId: string, ids: string[]) =>
    request<{ ids: string[] }>('POST', `/v1/tables/${tableId}/records/restore`, { ids }),

  /** Nhập một phần của file. Gửi lại cùng `idempotencyKey` thì không thêm hai lần. */
  importRecords: ({
    tableId,
    idempotencyKey,
    ...body
  }: {
    tableId: string
    keyField?: string
    records: RecordWrite['fields'][]
    idempotencyKey: string
  }) =>
    request<RecordImported>('POST', `/v1/tables/${tableId}/import`, body, 60_000, {
      'idempotency-key': idempotencyKey,
    }),
  /** Đường dẫn tải bảng về. Trình duyệt tự tải nên file lớn không nằm trong bộ nhớ. */
  exportPath: (tableId: string, as: 'xlsx' | 'csv', query: ExportQuery) =>
    `/v1/tables/${tableId}/export?as=${as}&query=${encodeURIComponent(JSON.stringify(query))}`,

  trash: () => request<List<TrashItem>>('GET', '/v1/data-trash'),
  restore: ({ kind, id, tableId }: TrashItem) => {
    if (kind === 'record') return dataApi.restoreRecords(tableId ?? '', [id])
    return request('POST', `/v1/${kind}s/${id}/restore`, {})
  },
}
export type DataApi = typeof dataApi
