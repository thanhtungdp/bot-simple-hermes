import type RFB from '@novnc/novnc'
import { api } from '@simple/chat-core'
import type { ScreenNotice, ScreenStatus } from '@simple/contracts'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useMe } from '../../app/session'
import { ScreenChannel } from './screen-channel'
import { KEYS, type KeyName, keysOf } from './screen-keys'

const FIRST_RETRY_MS = 1_000
const LONGEST_RETRY_MS = 15_000
const NO_LONGER_ALLOWED = 4403
/** noVNC tự thả các phím đã bấm khi khung hình mất chỗ gõ, nên gửi từng phím cách nhau một nhịp. */
const KEY_GAP_MS = 12

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Nối tới màn hình của một bot, tự nối lại khi mất mạng và giữ quyền điều khiển đang có. */
export function useScreen(agentId: string) {
  const { name: myName } = useMe()
  const host = useRef<HTMLDivElement>(null)
  const rfb = useRef<RFB>(undefined)
  const channel = useRef<ScreenChannel>(undefined)
  const [status, setStatus] = useState<ScreenStatus>()
  const [notice, setNotice] = useState<ScreenNotice>()
  const [live, setLive] = useState(false)
  const [error, setError] = useState<unknown>()
  const [round, setRound] = useState(0)

  const refresh = useCallback(async () => {
    try {
      setStatus(await api.screen.status(agentId))
      setError(undefined)
    } catch (failure) {
      setError(failure)
    }
  }, [agentId])
  useEffect(() => void refresh(), [refresh])

  const running = status?.running ?? false
  useEffect(() => {
    const target = host.current
    if (!running || !target) return
    let left = false
    let retry = FIRST_RETRY_MS
    let holding = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const connect = async () => {
      const { default: Rfb } = await import('@novnc/novnc')
      if (left) return
      let first = true
      const next = new ScreenChannel(agentId, (update) => {
        // Vừa nối lại sau khi mất mạng thì cầm lại chuột, trừ khi đồng nghiệp đã cầm thay.
        const stillMine = update.holder === 'other' && (!update.name || update.name === myName)
        if (first && holding && stillMine) next.command('take')
        else holding = update.holder === 'me'
        first = false
        client.viewOnly = update.holder !== 'me'
        if (update.holder === 'me') client.focus()
        setNotice(update)
      })
      const client = new Rfb(target, next, { shared: true })
      client.viewOnly = true
      client.scaleViewport = true
      client.background = 'transparent'
      client.qualityLevel = 7
      client.addEventListener('connect', () => {
        retry = FIRST_RETRY_MS
        setLive(true)
      })
      // noVNC đã gắn việc của nó vào `onclose` ngay lúc khởi tạo.
      const finish = next.onclose
      next.onclose = (event) => {
        finish?.(event)
        if (left) return
        setLive(false)
        setNotice(undefined)
        if (event.code === NO_LONGER_ALLOWED) return setStatus(undefined)
        timer = setTimeout(async () => {
          await refresh()
          if (!left) void connect()
        }, retry)
        retry = Math.min(retry * 2, LONGEST_RETRY_MS)
      }
      channel.current = next
      rfb.current = client
    }
    connect().catch(setError)
    return () => {
      left = true
      clearTimeout(timer)
      setLive(false)
      setNotice(undefined)
      channel.current?.close()
      channel.current = undefined
      rfb.current = undefined
      target.replaceChildren()
    }
  }, [agentId, running, refresh, round, myName])

  const change = useCallback(
    async (task: Promise<unknown>) => {
      try {
        await task
        await refresh()
        setRound((now) => now + 1)
      } catch (failure) {
        setError(failure)
      }
    },
    [refresh],
  )

  return {
    host,
    status,
    notice,
    live,
    error,
    refresh,
    start: () => change(api.screen.start(agentId)),
    stop: () => change(api.screen.stop(agentId)),
    take: () => channel.current?.command('take'),
    handBack: () => channel.current?.command('handBack'),
    press: (key: KeyName) => rfb.current?.sendKey(KEYS[key]),
    type: async (text: string) => {
      for (const key of keysOf(text)) {
        rfb.current?.sendKey(key)
        await wait(KEY_GAP_MS)
      }
    },
  }
}
