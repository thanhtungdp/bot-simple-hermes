import type { ForwardSource } from '@simple/chat-core'
import { create } from 'zustand'
import { ForwardDialog } from './forward-dialog'

const useForward = create<{ source?: ForwardSource | undefined }>(() => ({}))

export const forwardMessage = (source: ForwardSource) => useForward.setState({ source })

/** Bảng chọn nơi nhận nằm ngoài khung chat, nên tin cuộn đi hay danh sách vẽ lại cũng không mất. */
export function ForwardHost() {
  const { source } = useForward()
  if (!source) return null
  return (
    <ForwardDialog
      key={source.id}
      source={source}
      onClose={() => useForward.setState({ source: undefined })}
    />
  )
}
