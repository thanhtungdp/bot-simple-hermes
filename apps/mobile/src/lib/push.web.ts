import type { PushState } from './push'

export type { PushState }

/** Bản xem thử trên trình duyệt không nhận thông báo. */
const notReady = async (): Promise<PushState> => 'notReady'
export const turnOnPush = notReady
export const turnOffPush = notReady
export const resumePush = notReady
export const clearPushes = async () => {}
export const muteWhileViewing = () => {}
export const onPushTap = () => () => {}
