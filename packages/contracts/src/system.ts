import { z } from 'zod'
import { Timestamp } from './common'

/** Tên thư mục của bản sao lưu, cũng là thời điểm tạo theo giờ UTC. */
export const BackupId = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z$/)

export const BackupReason = z.enum(['nightly', 'manual', 'before-restore', 'before-update'])
export type BackupReason = z.infer<typeof BackupReason>

export const Backup = z.object({
  id: BackupId,
  createdAt: Timestamp,
  reason: BackupReason,
  /** Phiên bản Simple lúc sao lưu. */
  version: z.string(),
  /** Tổng dung lượng gồm dữ liệu và file, tính cả file dùng chung với bản khác. */
  bytes: z.number(),
})
export type Backup = z.infer<typeof Backup>

/** Việc bảo trì đang chạy hoặc vừa xong. Mỗi lúc chỉ có một việc. */
export const MaintenanceTask = z.object({
  kind: z.enum(['backup', 'restore']),
  /** Bản sao lưu đang tạo hoặc đang khôi phục. */
  backupId: BackupId.nullable(),
  state: z.enum(['waiting', 'running', 'done', 'failed']),
  error: z.string().nullable(),
  at: Timestamp,
})
export type MaintenanceTask = z.infer<typeof MaintenanceTask>

export const UpdateProgress = z.object({
  state: z.enum(['running', 'done', 'failed']),
  step: z.enum(['backup', 'download', 'build', 'restart', 'rollback']),
  at: Timestamp,
})
export type UpdateProgress = z.infer<typeof UpdateProgress>

export const HealthItem = z.object({
  id: z.enum(['database', 'storage', 'worker', 'agent', 'disk']),
  ok: z.boolean(),
  /** Tên máy chủ agent. Các phần khác để trống. */
  name: z.string().nullable(),
})
export type HealthItem = z.infer<typeof HealthItem>

export const SystemSettings = z.object({
  nightlyBackup: z.boolean(),
  /** Múi giờ để biết lúc nào là 2 giờ sáng. */
  timeZone: z.string().refine((value) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: value })
      return true
    } catch {
      return false
    }
  }, 'Múi giờ không đúng'),
  checkUpdates: z.boolean(),
  /** Thông báo trên điện thoại hiện cả nội dung tin. Tắt thì chỉ có tên người gửi. */
  pushText: z.boolean(),
})
export type SystemSettings = z.infer<typeof SystemSettings>

export const System = z.object({
  version: z.string(),
  /** Bản mới nhất đã biết. Trống khi chưa kiểm tra lần nào. */
  latest: z.object({ version: z.string(), checkedAt: Timestamp }).nullable(),
  publicUrl: z.string(),
  /** Máy chủ đã cài phần tự cập nhật, nên bấm nút là cập nhật được. */
  canUpdate: z.boolean(),
  update: UpdateProgress.nullable(),
  task: MaintenanceTask.nullable(),
  health: z.array(HealthItem),
  disk: z.object({ usedBytes: z.number(), totalBytes: z.number() }).nullable(),
  settings: SystemSettings,
})
export type System = z.infer<typeof System>
