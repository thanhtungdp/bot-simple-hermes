import type { FileInfo } from '@simple/contracts'
import { cx, IconButton } from '@simple/ui-web'
import { useRef, useState } from 'react'
import { useLocale } from '../../app/locale'
import { contentUrl } from '../files/file-kind'
import { clock } from './time'

const SPEEDS = [1, 1.5, 2]
/** Chỉ nghe một bản thu mỗi lúc. */
let playing: HTMLAudioElement | null = null

export function VoicePlayer({ file, mine }: { file: FileInfo; mine: boolean }) {
  const { t } = useLocale()
  const audio = useRef<HTMLAudioElement>(null)
  const [on, setOn] = useState(false)
  const [at, setAt] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [broken, setBroken] = useState(false)
  const length = file.duration ?? 0

  const toggle = () => {
    const element = audio.current
    if (!element) return
    if (on) return element.pause()
    if (playing !== element) playing?.pause()
    playing = element
    element.playbackRate = speed
    // Lỗi phát đã có `onError` lo.
    element.play().catch(() => {})
  }
  const nextSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1
    setSpeed(next)
    if (audio.current) audio.current.playbackRate = next
  }
  if (broken) {
    return (
      <a href={contentUrl(file.id, '?download=true')} className="underline">
        {t('voice.broken')}
      </a>
    )
  }
  return (
    <div
      className={cx(
        'flex w-72 max-w-full items-center gap-1.5 rounded-xl p-1.5 text-ink not-last:mb-2',
        mine ? 'bg-file-me' : 'bg-file-them',
      )}
    >
      {/* biome-ignore lint/a11y/useMediaCaption: tin thoại không có phụ đề */}
      <audio
        ref={audio}
        src={contentUrl(file.id)}
        preload="none"
        onPlay={() => setOn(true)}
        onPause={() => setOn(false)}
        onEnded={() => setAt(0)}
        onTimeUpdate={(event) => setAt(event.currentTarget.currentTime)}
        onError={() => setBroken(true)}
      />
      <IconButton
        filled
        icon={on ? 'pause' : 'play'}
        label={t(on ? 'voice.pause' : 'voice.play')}
        onClick={toggle}
      />
      <input
        type="range"
        min={0}
        max={length}
        step={0.1}
        value={Math.min(at, length)}
        aria-label={t('voice.position')}
        aria-valuetext={clock(at)}
        onChange={(event) => {
          const next = Number(event.target.value)
          setAt(next)
          if (audio.current) audio.current.currentTime = next
        }}
        className="h-11 min-w-0 flex-1 accent-accent"
      />
      <span className="w-9 text-right text-[12px] tabular-nums">
        {clock(on || at > 0 ? at : length)}
      </span>
      <button
        type="button"
        onClick={nextSpeed}
        aria-label={`${t('voice.speed')}: ${speed}x`}
        className="min-h-11 w-10 rounded-full text-[12px] font-bold hover:bg-hover"
      >
        {speed}x
      </button>
    </div>
  )
}
