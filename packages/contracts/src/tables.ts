import { z } from 'zod'
import { Id, Timestamp } from './common'
import { FileInfo } from './files'
import {
  CHOICE_COLORS,
  CURRENCIES,
  DATE_UNITS,
  FIELD_TYPES,
  FORMULA_RESULTS,
  LOOK_ICONS,
  MAX_CONDITIONS,
  MAX_FIELDS,
  MAX_FORMULA,
  MAX_LINKS,
  MAX_PAGE,
  MAX_RECORDS_PER_CALL,
  SENSITIVITIES,
  VIEW_TYPES,
} from './table-values'

const Name = z.string().trim().min(1).max(80)

/** Người và nhóm quyền: chỉ xem hoặc được sửa. Không có trong danh sách là không thấy. */
export const DataLevel = z.enum(['read', 'edit'])
export type DataLevel = z.infer<typeof DataLevel>

/**
 * Nhãn nhạy cảm của bảng hoặc cột. Nội bộ: giá trị không có trong thông báo đẩy và webhook. Mật: thêm
 * không xuất ra file, không vào tin tự động, và bot không đọc trừ khi được cấp riêng.
 */
export const Sensitivity = z.enum(SENSITIVITIES)
export type Sensitivity = z.infer<typeof Sensitivity>

/** Icon và màu của bộ dữ liệu hoặc bảng. */
export const Look = z.object({ icon: z.enum(LOOK_ICONS), color: z.enum(CHOICE_COLORS) })
export type Look = z.infer<typeof Look>
const OwnLook = Look.nullable().describe('Trống thì app tự chọn theo tên')

export const FieldKind = z.enum(FIELD_TYPES)

export const Choice = z.object({
  id: Id,
  name: Name,
  color: z.enum(CHOICE_COLORS),
  done: z.boolean().describe('Chọn mục này nghĩa là việc đã xong'),
})
export type Choice = z.infer<typeof Choice>
export const NewChoice = Choice.partial().required({ name: true })
export type NewChoice = z.infer<typeof NewChoice>

export const AutoNumber = z.object({
  prefix: z
    .string()
    .max(12)
    .regex(/^\S*$/, 'Phần đầu không được có dấu cách')
    .default('')
    .describe('Phần chữ đứng trước, ví dụ DH-'),
  digits: z.number().int().min(1).max(10).default(4).describe('Ít hơn thì thêm số 0 ở trước'),
  start: z.number().int().min(0).max(1_000_000_000).default(1).describe('Số của dòng đầu tiên'),
})
export type AutoNumber = z.infer<typeof AutoNumber>

export const Formula = z.object({
  text: z.string().describe('Công thức viết bằng tên cột hiện giờ'),
  result: z.enum(FORMULA_RESULTS),
  tables: z.array(Id).describe('Các bảng khác mà kết quả phụ thuộc vào'),
  error: z.string().nullable().describe('Vì sao công thức không còn tính được'),
  lookup: z.boolean().describe('Chỉ lấy nguyên một cột của dòng được liên kết, không tính gì thêm'),
})
export type Formula = z.infer<typeof Formula>
const FormulaText = z
  .string()
  .trim()
  .min(1)
  .max(MAX_FORMULA)
  .describe(
    'Tên cột đặt trong {…}. Cùng dòng: {Số lượng} * {Đơn giá}. Cột của dòng được liên kết: ' +
      '{Sản phẩm.Giá bán}. Cộng các dòng ở bảng khác đang liên kết tới dòng này: ' +
      'SUM({Đơn hàng.Giá trị}, {Đơn hàng.Trạng thái} = "Đã giao"). Hàm: SUM, COUNT, AVG, MIN, MAX, ' +
      'IF, AND, OR, NOT, ROUND, ABS, TODAY, ISBLANK. Nối chữ bằng &',
  )

export const Field = z.object({
  id: Id,
  tableId: Id,
  name: Name,
  type: FieldKind,
  /** Chỉ có ở cột chọn một. */
  choices: z.array(Choice),
  linkTableId: Id.nullable().describe('Bảng được liên kết tới'),
  single: z.boolean().describe('Cột liên kết: mỗi dòng chỉ nối tới một dòng'),
  /** Báo quá hạn, chỉ có ở cột ngày. */
  due: z.boolean(),
  currency: z
    .enum(CURRENCIES)
    .nullable()
    .describe('Đơn vị của cột tiền và của công thức ra tiền. Trống là không có hoặc không rõ'),
  auto: AutoNumber.nullable().describe('Cách viết của cột số tự tăng'),
  formula: Formula.nullable().describe('Chỉ có ở cột công thức'),
  position: z.number().int().describe('Cột đầu tiên là tên của dòng'),
  locked: z.boolean().describe('Bên đang gọi chỉ được xem cột này'),
  sensitivity: Sensitivity,
})
export type Field = z.infer<typeof Field>

export const NewField = z.object({
  name: Name,
  type: FieldKind,
  choices: z.array(NewChoice).max(200).optional().describe('Các lựa chọn của cột chọn một'),
  linkTableId: Id.optional().describe('Bắt buộc với cột liên kết bảng'),
  single: z.boolean().optional().describe('Cột liên kết: mỗi dòng chỉ nối tới một dòng'),
  due: z.boolean().optional().describe('Cột ngày: báo quá hạn khi việc chưa xong'),
  currency: z
    .enum(CURRENCIES)
    .optional()
    .describe(
      'Cột tiền: mã đơn vị như VND, USD. Bỏ trống thì theo cột tiền khác trong bảng, không có thì ' +
        'VND. Công thức: bỏ trống thì theo các cột tiền được dùng',
    ),
  auto: AutoNumber.optional().describe('Cột số tự tăng, máy tự điền cho cả các dòng đang có'),
  formula: FormulaText.optional(),
})
export type NewField = z.infer<typeof NewField>

export const FormulaCheck = z.object({ tableId: Id, fieldId: Id.optional(), text: FormulaText })
export const FormulaChecked = z.object({
  error: z.string().nullable(),
  result: z.enum(FORMULA_RESULTS).nullable(),
  currency: z.enum(CURRENCIES).nullable().describe('Đơn vị khi kết quả là tiền'),
  samples: z.array(
    z.object({
      title: z.string(),
      value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
    }),
  ),
})
export type FormulaChecked = z.infer<typeof FormulaChecked>
export const FormulaColumn = z.object({
  name: z.string().describe('Viết trong {…}'),
  type: z.enum(FIELD_TYPES),
  table: z.string().nullable().describe('Tên đường đi sang bảng khác, trống là cột của bảng này'),
  many: z.boolean().describe('Nối tới nhiều dòng nên phải nằm trong SUM, COUNT…'),
})
export type FormulaColumn = z.infer<typeof FormulaColumn>

export const FILTER_OPS = [
  'is',
  'isNot',
  'contains',
  'notContains',
  'gt',
  'gte',
  'lt',
  'lte',
  'isAny',
  'isNone',
  'empty',
  'notEmpty',
  'overdue',
  'today',
  'next7',
  'thisMonth',
] as const
export const FilterOp = z.enum(FILTER_OPS)
export type FilterOp = z.infer<typeof FilterOp>

const Scalar = z.union([z.string().max(500), z.number(), z.boolean()])
export const Condition = z.object({
  field: z.string().min(1).max(80).describe('Mã cột hoặc tên cột'),
  op: FilterOp,
  value: z
    .union([Scalar, z.array(Scalar).max(200)])
    .optional()
    .describe('Lựa chọn và người nhận mã hoặc tên. isAny và isNone nhận danh sách.'),
})
export type Condition = z.infer<typeof Condition>

export const Filter = z.object({
  match: z.enum(['all', 'any']).default('all'),
  conditions: z.array(Condition).max(MAX_CONDITIONS),
})
export type Filter = z.infer<typeof Filter>

export const Sort = z.object({
  field: z.string().min(1).max(80).describe('Mã cột hoặc tên cột'),
  desc: z.boolean().default(false),
})
export type Sort = z.infer<typeof Sort>

export const ViewKind = z.enum(VIEW_TYPES)

/** Lưới gom dòng theo nhiều nhất chừng này cột, lồng nhau. */
export const MAX_GROUP_LEVELS = 3
const MAX_SORTS = 3

export const ViewConfig = z.object({
  filter: Filter,
  sorts: z.array(Sort).max(MAX_SORTS),
  groups: z
    .array(Sort)
    .max(MAX_GROUP_LEVELS)
    .optional()
    .describe('Lưới: gom dòng theo các cột này, cột đầu ở ngoài cùng'),
  hidden: z.array(Id).max(MAX_FIELDS).describe('Các cột đang ẩn'),
  widths: z.record(Id, z.number().int().min(60).max(800)),
  by: z
    .string()
    .min(1)
    .max(80)
    .nullable()
    .optional()
    .describe(
      'Cột mà kiểu xem dựng quanh, mã hoặc tên. Kanban: cột chọn một hoặc cột người. Lịch: cột ngày. ' +
        'Gantt: cột ngày bắt đầu. Bản đồ: cột vị trí',
    ),
  until: z
    .string()
    .min(1)
    .max(80)
    .nullable()
    .optional()
    .describe('Gantt: cột ngày kết thúc, mã hoặc tên. null là mỗi việc một ngày'),
  tint: z
    .string()
    .min(1)
    .max(80)
    .nullable()
    .optional()
    .describe('Gantt, Bản đồ: tô màu theo cột chọn một này, mã hoặc tên. null là một màu'),
})
export type ViewConfig = z.infer<typeof ViewConfig>

export const View = z.object({
  id: Id,
  tableId: Id,
  name: Name,
  type: ViewKind,
  config: ViewConfig,
  position: z.number().int(),
  limited: z.boolean().describe('Chỉ vài nhóm được thấy, và chỉ người dựng bảng sửa được'),
  groupIds: z.array(Id).describe('Những nhóm được thấy khi có giới hạn'),
  userIds: z.array(Id).describe('Những người được thấy khi có giới hạn'),
})
export type View = z.infer<typeof View>

export const TableSummary = z.object({
  id: Id,
  baseId: Id,
  name: Name,
  look: OwnLook,
  position: z.number().int(),
  count: z.number().int().describe('Bảng lớn thì là số ước lượng'),
  sensitivity: Sensitivity,
})
export type TableSummary = z.infer<typeof TableSummary>

export const Base = z.object({
  id: Id,
  name: Name,
  look: OwnLook,
  level: DataLevel.describe('Bên đang gọi được làm gì với bộ này'),
  partial: z.boolean().describe('Chỉ thấy một phần dữ liệu, nên không đổi được cấu trúc'),
  tables: z.array(TableSummary),
})
export type Base = z.infer<typeof Base>

/** Đủ để vẽ một bảng: cột và các cách xem. */
export const Table = TableSummary.extend({
  level: DataLevel,
  partial: z.boolean(),
  fields: z.array(Field),
  views: z.array(View),
})
export type Table = z.infer<typeof Table>

export const LinkedRecord = z.object({
  id: Id,
  title: z.string().nullable().describe('Trống khi không có quyền xem bảng được liên kết'),
})
export type LinkedRecord = z.infer<typeof LinkedRecord>

export const CellValue = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(LinkedRecord),
  z.array(FileInfo),
  z.null(),
])
export type CellValue = z.infer<typeof CellValue>

export const TableRecord = z.object({
  id: Id,
  seq: z.number().int().describe('Số thứ tự lúc tạo, không đổi'),
  fields: z.record(z.string(), CellValue).describe('Ô trống không có mặt'),
  createdAt: Timestamp,
  updatedAt: Timestamp,
})
export type TableRecord = z.infer<typeof TableRecord>

/** Ô nhận cả mã lẫn chữ thường ngày, để Excel, phần mềm khác và bot đều ghi được. */
export const CellInput = z.union([
  z.string().max(10_000),
  z.number(),
  z.boolean(),
  z.array(z.string().max(500)).max(MAX_LINKS),
  z.null(),
])
export type CellInput = z.infer<typeof CellInput>

export const RecordFields = z
  .record(z.string().min(1).max(80), CellInput)
  .describe(
    'Khóa là mã cột hoặc tên cột. Số nhận "12,5 triệu", ngày nhận 2026-12-31 hoặc 31/12/2026, ' +
      'lựa chọn và người nhận tên hoặc mã, liên kết nhận danh sách mã hoặc tên dòng, ' +
      'file và hình ảnh nhận danh sách mã file đã tải lên bảng này. null để xóa ô.',
  )
export type RecordFields = z.infer<typeof RecordFields>

const Search = z.string().trim().max(200).optional().describe('Tìm không cần dấu')
export const RecordFormat = z
  .enum(['ids', 'names'])
  .default('ids')
  .describe('names: khóa là tên cột, lựa chọn và người hiện bằng tên. Bot nên dùng names.')

export const RecordScope = z.object({
  tableId: Id,
  viewId: Id.optional().describe('Dùng bộ lọc và cách sắp xếp đã lưu của một cách xem'),
  filter: Filter.optional().describe('Thay cho bộ lọc của cách xem'),
  also: z
    .array(Condition)
    .max(5)
    .optional()
    .describe('Điều kiện luôn phải đúng, thêm vào bộ lọc đang dùng'),
  search: Search,
  today: z.iso.date().optional().describe('Ngày hôm nay ở nơi người dùng'),
})

export const RecordQuery = RecordScope.extend({
  sorts: z
    .array(Sort)
    .max(MAX_SORTS + MAX_GROUP_LEVELS)
    .optional()
    .describe('Bỏ trống thì theo thứ tự tạo'),
  limit: z.number().int().min(1).max(MAX_PAGE).default(100),
  offset: z.number().int().min(0).max(100_000_000).optional().describe('Nhảy tới dòng thứ mấy'),
  cursor: z
    .string()
    .max(200)
    .optional()
    .describe('nextCursor của trang trước. Muốn lấy hết bảng thì không sắp xếp để không sót dòng.'),
  fields: z
    .array(z.string().min(1).max(80))
    .max(MAX_FIELDS)
    .optional()
    .describe('Chỉ lấy các cột này'),
  format: RecordFormat,
})
export type RecordQuery = z.input<typeof RecordQuery>

export const RecordExport = RecordQuery.pick({
  tableId: true,
  viewId: true,
  filter: true,
  also: true,
  search: true,
  today: true,
  sorts: true,
  fields: true,
}).extend({ as: z.enum(['xlsx', 'csv']).default('xlsx') })
export type RecordExport = z.infer<typeof RecordExport>

/** Nhập từ Excel, CSV: ô sai thì để trống và báo lại, thay vì bỏ cả lần gửi. */
export const RecordImport = z.object({
  tableId: Id,
  keyField: z
    .string()
    .min(1)
    .max(80)
    .optional()
    .describe('Có thì dòng cùng giá trị ở cột này được sửa thay vì thêm mới, ví dụ Mã đơn'),
  records: z.array(RecordFields).min(1).max(MAX_RECORDS_PER_CALL),
})
export const RecordImported = z.object({
  created: z.number().int(),
  updated: z.number().int(),
  skipped: z.number().int().describe('Số ô không đọc được nên để nguyên hoặc để trống'),
  issues: z
    .array(z.object({ row: z.number().int(), field: z.string(), message: z.string() }))
    .describe('Nhiều nhất 100 ô đầu tiên không đọc được. row đếm từ 0 trong lần gửi này'),
})
export type RecordImported = z.infer<typeof RecordImported>

export const RecordPage = z.object({
  items: z.array(TableRecord),
  nextCursor: z.string().nullable(),
})
export type RecordPage = z.infer<typeof RecordPage>

/** Bảng nhiều nhất chừng này dòng thì máy của người dùng giữ được trọn. */
export const MAX_WHOLE = 10_000
export const WholeQuery = z.object({
  tableId: Id,
  most: z.number().int().min(1).max(MAX_WHOLE).default(MAX_WHOLE),
  since: z.string().max(200).optional().describe('mark của lần trước, để chỉ lấy phần đã đổi'),
  after: z.number().int().min(0).optional().describe('next của trang trước'),
})
export type WholeQuery = z.input<typeof WholeQuery>
export const WholePage = z.object({
  kind: z
    .enum(['part', 'changes', 'no'])
    .describe('part là một trang của cả bảng, changes là phần đã đổi, no là bảng không giữ trọn'),
  mark: z.string().describe('Gửi lại ở since. Khi tải nhiều trang thì dùng mark của trang đầu'),
  items: z.array(TableRecord),
  gone: z.array(Id).describe('Các dòng không còn trong bảng'),
  next: z.number().int().nullable(),
  watch: z.array(Id).describe('Các bảng khác có dòng đổi thì bảng này cũng có thể đổi theo'),
})
export type WholePage = z.infer<typeof WholePage>

export const Measure = z.object({
  field: z.string().min(1).max(80).describe('Cột số hoặc cột tiền'),
  fn: z.enum(['sum', 'avg', 'min', 'max']),
})
export type Measure = z.infer<typeof Measure>
export const RecordSummaryQuery = RecordScope.extend({
  groupBy: z
    .string()
    .min(1)
    .max(80)
    .optional()
    .describe('Cột chọn một, người, liên kết, đánh dấu hoặc ngày'),
  unit: z.enum(DATE_UNITS).default('day').describe('Cách gom khi groupBy là ngày'),
  measures: z.array(Measure).max(20).default([]),
  order: z
    .enum(['count', 'value', 'key'])
    .default('count')
    .describe('Nhóm nào trước: đông dòng nhất, measures đầu tiên lớn nhất, hoặc mới nhất'),
  top: z.number().int().min(1).max(200).default(200).describe('Nhiều nhất bao nhiêu nhóm'),
})
export type RecordSummaryQuery = z.input<typeof RecordSummaryQuery>

export const SummaryRow = z.object({
  key: z
    .string()
    .nullable()
    .describe(
      'Mã lựa chọn, mã người, mã dòng được liên kết, true/false hoặc ngày. Trống là ô trống',
    ),
  label: z.string(),
  count: z.number().int(),
  values: z.array(z.number().nullable()).describe('Theo đúng thứ tự của measures'),
})
export type SummaryRow = z.infer<typeof SummaryRow>

export const RecordSummary = z.object({
  total: SummaryRow,
  groups: z.array(SummaryRow).describe('Theo thứ tự đã chọn ở order'),
})
export type RecordSummary = z.infer<typeof RecordSummary>

/** Nhiều nhóm hơn mức này thì không ai đọc hết, và cũng nặng máy. */
export const MAX_GROUPS_SHOWN = 5_000
export const RecordGroupsQuery = RecordScope.extend({
  groups: z.array(Sort).min(1).max(MAX_GROUP_LEVELS).describe('Cột đầu ở ngoài cùng'),
  measures: z.array(z.string().min(1).max(80)).max(20).default([]).describe('Cột cần cộng'),
})
export type RecordGroupsQuery = z.input<typeof RecordGroupsQuery>
export const RecordGroup = z.object({
  keys: z
    .array(z.string().nullable())
    .describe('Một giá trị cho mỗi tầng: mã lựa chọn, mã người, ngày, chữ, tên dòng được nối'),
  count: z.number().int(),
  values: z.array(z.number().nullable()).describe('Tổng, theo thứ tự của measures'),
})
export type RecordGroup = z.infer<typeof RecordGroup>
export const RecordGroups = z.object({
  levels: z
    .number()
    .int()
    .describe(
      `Số tầng tính được. Quá ${MAX_GROUPS_SHOWN} nhóm thì bớt tầng trong cùng, có thể còn 0`,
    ),
  exact: z.boolean().describe('Lọc đúng bằng keys thì ra đúng các dòng của nhóm'),
  groups: z.array(RecordGroup).describe('Theo đúng thứ tự dòng khi sắp xếp theo groups'),
})
export type RecordGroups = z.infer<typeof RecordGroups>

/** Tới mức này thì bản đồ nhận từng điểm một lần rồi tự gom, phóng to thu nhỏ không phải hỏi lại. */
export const MAX_PLACES = 20_000
const Latitude = z.number().min(-90).max(90)
const Longitude = z.number().min(-180).max(180)
export const MapBox = z.object({
  south: Latitude,
  west: Longitude,
  north: Latitude,
  east: Longitude,
})
export type MapBox = z.infer<typeof MapBox>
export const RecordPlacesQuery = RecordScope.extend({
  field: z.string().min(1).max(80).describe('Cột vị trí, mã hoặc tên'),
  tint: z.string().min(1).max(80).optional().describe('Cột chọn một để tô màu'),
  box: MapBox.optional().describe(
    'Chỉ trong khung này. `west` lớn hơn `east` là khung vắt qua 180°',
  ),
  zoom: z.number().min(0).max(24).default(4).describe('Mức phóng to, để biết gom dày hay thưa'),
})
export type RecordPlacesQuery = z.input<typeof RecordPlacesQuery>
export const RecordPlace = z.object({
  id: Id.nullable().describe('Mã dòng. Trống khi là nhiều dòng gom lại'),
  title: z.string(),
  lat: z.number(),
  lng: z.number(),
  count: z.number().int(),
  tint: z.string().nullable().describe('Mã lựa chọn của cột tô màu'),
})
export type RecordPlace = z.infer<typeof RecordPlace>
export const RecordPlaces = z.object({
  exact: z
    .boolean()
    .describe(`Đã đủ mọi điểm. Quá ${MAX_PLACES} điểm thì các điểm gần nhau được gom lại`),
  box: MapBox.extend({ east: z.number().min(-180).max(360) })
    .nullable()
    .describe('Khung vừa ôm hết các điểm trả về. `east` lớn hơn 180 là khung vắt qua 180°'),
  places: z.array(RecordPlace),
})
export type RecordPlaces = z.infer<typeof RecordPlaces>

export const RecordIds = z.array(Id).min(1).max(MAX_RECORDS_PER_CALL)

export const RecordChange = z.object({
  id: Id,
  action: z.enum(['created', 'updated', 'deleted', 'restored']),
  actorKind: z.enum(['user', 'bot', 'system']),
  actorId: Id.nullable(),
  actorName: z.string(),
  askedBy: z.string().nullable().describe('Người đã nhờ bot làm việc này'),
  changes: z.array(z.object({ field: z.string(), from: z.string(), to: z.string() })),
  createdAt: Timestamp,
})
export type RecordChange = z.infer<typeof RecordChange>

export const RelatedGroup = z.object({
  tableId: Id,
  tableName: z.string(),
  baseName: z.string(),
  fieldId: Id.describe('Cột ở bảng kia đang liên kết tới dòng này'),
  count: z.number().int(),
  items: z.array(z.object({ id: Id, title: z.string() })),
})
export type RelatedGroup = z.infer<typeof RelatedGroup>

export const TrashItem = z.object({
  kind: z.enum(['base', 'table', 'field', 'record']),
  id: Id,
  tableId: Id.nullable(),
  name: z.string(),
  /** Bảng hoặc bộ dữ liệu chứa nó. */
  place: z.string(),
  deletedAt: Timestamp,
})
export type TrashItem = z.infer<typeof TrashItem>

export const TemplateInfo = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  look: Look,
  tables: z.array(z.object({ name: z.string(), views: z.array(ViewKind) })),
})
export type TemplateInfo = z.infer<typeof TemplateInfo>
