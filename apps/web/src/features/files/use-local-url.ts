import type { ChatEngine } from '@simple/chat-core'
import { useEffect, useState } from 'react'

/** Đường dẫn tạm tới file trên máy, được thu hồi khi không còn hiện nữa. */
export function useLocalUrl(engine: ChatEngine, key: string): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let made: string | undefined
    let gone = false
    const load = async () => {
      const blob = await engine.files.read(key)
      if (!(blob instanceof Blob) || gone) return
      made = URL.createObjectURL(blob)
      setUrl(made)
    }
    void load()
    return () => {
      gone = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [engine, key])
  return url
}
