import { type RefAttributes, useImperativeHandle, useRef } from 'react'
import type { FrameHandle, FrameProps } from './web-frame'

/** Bản chạy trong trình duyệt, chỉ dùng để thử khi lập trình. */
export function WebFrame({ ref, uri, onMessage }: FrameProps & RefAttributes<FrameHandle>) {
  const frame = useRef<HTMLIFrameElement>(null)
  useImperativeHandle(
    ref,
    () => ({
      run: (script) => {
        const page = frame.current?.contentWindow as (Window & typeof globalThis) | null
        page?.eval(script)
      },
    }),
    [],
  )
  return (
    <iframe
      ref={(element) => {
        frame.current = element
        const page = element?.contentWindow
        if (page) Object.assign(page, { ReactNativeWebView: { postMessage: onMessage } })
      }}
      onLoad={({ currentTarget }) => {
        Object.assign(currentTarget.contentWindow ?? {}, {
          ReactNativeWebView: { postMessage: onMessage },
        })
      }}
      title="chart"
      src={uri}
      style={{ position: 'absolute', width: '100%', height: '100%', border: 'none' }}
    />
  )
}
