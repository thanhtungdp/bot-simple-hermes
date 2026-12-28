import { run } from '../drivers/run'
import { launchd } from './launchd'
import { systemd } from './systemd'

/** Cách giữ Connector chạy nền trên từng hệ điều hành. */
export interface Service {
  /** Cài và bật ngay. Trả về `false` khi máy này không có trình quản lý dịch vụ quen thuộc. */
  install(): Promise<boolean>
  remove(): Promise<void>
}

export const ok = async (program: string, args: string[]) =>
  (await run(program, args, 20_000)).code === 0

export const service = (): Service => (process.platform === 'darwin' ? launchd : systemd)
