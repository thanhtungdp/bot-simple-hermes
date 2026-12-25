import { BotProblem, type CallLine, Questions } from '@simple/chat-core'
import type { LiveCall } from '@simple/contracts'
import type { WebSetup } from './dial'
import { muteLive, readLive, sayLive } from './live-wire'

const GATHER_MS = 400
const ANSWER_MS = 15_000
/** Bản chép lời tới sau tiếng nói một chút, nên chờ cho đủ câu rồi mới giao việc cho bot. */
const SETTLE_MS = 700
/** Giọng nói ngừng khoảng này thì coi như đã nói xong. */
const QUIET_MS = 1_200

const gathered = (peer: RTCPeerConnection) =>
  new Promise<void>((resolve) => {
    if (peer.iceGatheringState === 'complete') return resolve()
    peer.onicegatheringstatechange = () => peer.iceGatheringState === 'complete' && resolve()
    setTimeout(resolve, GATHER_MS)
  })

const opened = (channel: RTCDataChannel) =>
  new Promise<void>((resolve, reject) => {
    channel.onopen = () => resolve()
    setTimeout(() => reject(new Error('timeout')), ANSWER_MS)
  })

/** Gọi liền mạch: âm thanh đi thẳng tới dịch vụ giọng nói, chỉ phần việc mới tới bot. */
export async function openLiveLine(setup: WebSetup): Promise<CallLine> {
  const { api, conversation, mic, audio, events } = setup
  const { id } = conversation
  const peer = new RTCPeerConnection()
  const player = new Audio()
  player.autoplay = true
  peer.ontrack = ({ streams }) => {
    player.srcObject = streams[0] ?? null
    player.play().catch(events.onProblem)
  }
  for (const track of mic.getAudioTracks()) peer.addTrack(track, mic)
  const channel = peer.createDataChannel('oai-events')

  let call: LiveCall | undefined
  let closed = false
  let muted = false
  const release = () => {
    closed = true
    peer.close()
    player.srcObject = null
    if (call?.releaseId) api.voice.close(id, call.releaseId).catch(() => {})
  }
  try {
    await peer.setLocalDescription(await peer.createOffer())
    await gathered(peer)
    call = await api.voice.open(id, setup.topicId, peer.localDescription?.sdp ?? '')
    await peer.setRemoteDescription({ type: 'answer', sdp: call.sdp })
    await opened(channel)
  } catch (error) {
    release()
    throw error
  }

  const { dialect } = call
  const questions = new Questions(setup)
  const send = (event: object) => {
    if (channel.readyState === 'open') channel.send(JSON.stringify(event))
  }
  /** Lời người dùng từ lần giao việc trước, và câu đang hiện trên màn hình. */
  let asked = ''
  let heard = ''
  let said = ''
  let working = false
  let quiet: ReturnType<typeof setTimeout> | undefined
  const rest = () => events.onPhase(working ? 'thinking' : 'listening')
  const talk = (phase: 'hearing' | 'speaking') => {
    events.onPhase(phase)
    clearTimeout(quiet)
    quiet = setTimeout(rest, QUIET_MS)
  }

  const give = async (taskId: string) => {
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS))
    const text = asked.trim() || heard.trim()
    asked = ''
    if (!text || closed) return
    working = true
    const end = () => {
      working = false
      rest()
    }
    try {
      await questions.ask(text, {
        onRun: ({ status }) => status === 'waiting' && events.onPhase('approval'),
        onSentence: (sentence) => {
          for (const event of sayLive(dialect, taskId, sentence)) send(event)
        },
        onEnd: ({ error }) => {
          if (error) events.onProblem(new BotProblem(error))
          end()
        },
      })
      if (closed) questions.close()
    } catch (error) {
      events.onProblem(error)
      end()
    }
  }
  const drop = () => {
    if (!closed) events.onDropped()
  }
  channel.onclose = drop
  peer.onconnectionstatechange = () => peer.connectionState === 'failed' && drop()
  channel.onmessage = ({ data }) => {
    const event = readLive(String(data))
    if (event?.type === 'mine') {
      if (said) heard = ''
      said = ''
      asked += event.text
      heard += event.text
      events.onHeard(heard)
      talk('hearing')
    }
    if (event?.type === 'bot') {
      said += event.text
      events.onSaid(said)
      talk('speaking')
    }
    if (event?.type === 'task') void give(event.id)
    if (event?.type === 'error') events.onProblem(new BotProblem(event.message))
    if (event?.type === 'closed') drop()
  }

  const meter = audio.createAnalyser()
  meter.fftSize = 512
  const samples = new Uint8Array(meter.fftSize)
  audio.createMediaStreamSource(mic).connect(meter)
  events.onPhase('listening')
  return {
    level: () => {
      if (muted) return 0
      meter.getByteTimeDomainData(samples)
      return Math.min(1, samples.reduce((top, x) => Math.max(top, Math.abs(x - 128)), 0) / 64)
    },
    mute: (on) => {
      muted = on
      send(muteLive(dialect, on))
    },
    close: () => {
      clearTimeout(quiet)
      questions.close()
      if (dialect === 'standard') send({ type: 'session.close' })
      release()
    },
  }
}
