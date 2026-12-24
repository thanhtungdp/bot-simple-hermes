declare module '@novnc/novnc' {
  /** Phần của noVNC mà Simple dùng. */
  export default class RFB extends EventTarget {
    constructor(target: HTMLElement, channel: object, options?: { shared?: boolean })
    viewOnly: boolean
    scaleViewport: boolean
    background: string
    qualityLevel: number
    disconnect(): void
    focus(): void
    sendKey(keysym: number, code?: string, down?: boolean): void
  }
}
