import { MAX_VOICE_SECONDS } from '@simple/contracts/limits'
import { useCallback, useEffect, useRef, useState } from 'react'

/** AAC đứng đầu vì trình duyệt nào cũng nghe được. */
const TYPES = [
  ['audio/mp4;codecs=mp4a.40.2', 'm4a'],
  ['audio/webm;codecs=opus', 'webm'],
  ['audio/mp4', 'm4a'],
  ['audio/ogg;codecs=opus', 'ogg'],
] as const

export interface Recording {
  blob: Blob
  extension: string
  duration: number
}

interface Session {
  recorder: MediaRecorder
  extension: string
  chunks: Blob[]
}

const supported = () =>
  typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)

const release = ({ recorder }: Session) => {
  for (const track of recorder.stream.getTracks()) track.stop()
}

/** Thu âm từ micro. `seconds` là `null` khi không thu. */
export function useRecorder() {
  const session = useRef<Session>(undefined)
  const [seconds, setSeconds] = useState<number | null>(null)
  const recording = seconds !== null
  const full = recording && seconds >= MAX_VOICE_SECONDS

  const cancel = useCallback(() => {
    if (session.current) release(session.current)
    session.current = undefined
    setSeconds(null)
  }, [])
  // Rời cuộc trò chuyện thì bỏ bản thu và tắt micro.
  useEffect(() => cancel, [cancel])

  useEffect(() => {
    if (!recording || full) return
    const timer = setInterval(() => setSeconds((now) => (now ?? 0) + 1), 1000)
    return () => clearInterval(timer)
  }, [recording, full])
  useEffect(() => {
    if (full) session.current?.recorder.pause()
  }, [full])

  /** Ném lỗi khi người dùng hoặc trình duyệt không cho dùng micro. */
  const start = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const [mimeType, extension] = TYPES.find(([type]) => MediaRecorder.isTypeSupported(type)) ?? []
    const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 48_000 })
    const chunks: Blob[] = []
    recorder.ondataavailable = ({ data }) => chunks.push(data)
    session.current = { recorder, chunks, extension: extension ?? 'webm' }
    recorder.start(1000)
    setSeconds(0)
  }

  const finish = () =>
    new Promise<Recording | undefined>((resolve) => {
      const current = session.current
      if (!current) return resolve(undefined)
      const { recorder, chunks, extension } = current
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType.split(';')[0] ?? '' })
        cancel()
        resolve(
          blob.size > 0 ? { blob, extension, duration: Math.max(1, seconds ?? 1) } : undefined,
        )
      }
      recorder.stop()
    })

  return { supported: supported(), seconds, full, start, finish, cancel }
}
