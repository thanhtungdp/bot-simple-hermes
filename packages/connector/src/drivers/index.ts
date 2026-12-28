import type { AgentDriver } from './driver'
import { HermesDriver } from './hermes'

export type { AgentDriver, Target } from './driver'

/** Thêm loại agent mới thì đăng ký trình điều khiển ở đây. */
export const createDrivers = (): AgentDriver[] => [new HermesDriver()]
