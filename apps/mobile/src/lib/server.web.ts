/** Bản chạy trong trình duyệt chỉ để kiểm tra giao diện, nằm cùng địa chỉ với máy chủ. */
export const serverOrigin = () => location.origin
export const authHeaders = (): Record<string, string> => ({})
export const chooseServer = (_next: string) => {}
export const forgetSession = () => {}
export const openSocket = () => new WebSocket(`${location.origin.replace(/^http/, 'ws')}/ws`)
