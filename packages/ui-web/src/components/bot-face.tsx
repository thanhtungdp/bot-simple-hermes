import {
  BOT_CORNERS,
  BOT_INK,
  BOT_SCREEN_LIGHT,
  BOT_SHAPES,
  BOT_VIEWBOX,
  type BotMood,
  type BotShapeName,
  BUSY_MOODS,
} from '@simple/brand'
import { avatarSrc } from '../avatar-src'
import './bot-face.css'

export interface BotFaceProps {
  color: string
  shape: BotShapeName
  /** Mã ảnh thay cho hình khối. */
  avatar?: string | null
  mood?: BotMood
  size?: number
}

const line = { fill: 'none', stroke: BOT_INK, strokeWidth: 4, strokeLinecap: 'round' } as const

function Eyes({ mood }: { mood: BotMood }) {
  if (mood === 'done') return <path d="M18 31q5.5-9 11 0M35 31q5.5-9 11 0" {...line} />
  if (mood === 'sleep') return <path d="M18 29h10M36 29h10" {...line} />
  return (
    <>
      <rect className="eye" x="20" y="21" width="7" height="13" rx="3.5" fill={BOT_INK} />
      <rect className="eye" x="37" y="21" width="7" height="13" rx="3.5" fill={BOT_INK} />
    </>
  )
}

/** Nhìn mặt bot là biết đang làm gì: rảnh, đang nghĩ, đang làm, chờ duyệt, xong, tạm dừng. */
export function BotFace({ avatar, ...look }: BotFaceProps) {
  const { shape, mood = 'idle', size = 44 } = look
  if (!avatar) return <DrawnFace {...look} />
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <img
        src={avatarSrc(avatar)}
        alt=""
        loading="lazy"
        className="size-full object-cover"
        style={{ borderRadius: size * BOT_CORNERS[shape] }}
      />
      {BUSY_MOODS.includes(mood) && (
        <span className="absolute -right-1 -bottom-1">
          <DrawnFace {...look} size={Math.max(18, size * 0.46)} />
        </span>
      )}
    </span>
  )
}

function DrawnFace({ color, shape, mood = 'idle', size = 44 }: Omit<BotFaceProps, 'avatar'>) {
  return (
    <svg
      aria-hidden="true"
      className={`bot bot-${mood}`}
      width={size}
      height={size}
      viewBox={BOT_VIEWBOX}
    >
      <g className="body">
        <path d={BOT_SHAPES[shape]} fill={color} />
        <g className="eyes">
          <Eyes mood={mood} />
        </g>
        {mood === 'typing' && (
          <g fill={BOT_INK}>
            <circle className="dot" cx="24" cy="43" r="2.6" />
            <circle className="dot" cx="32" cy="43" r="2.6" />
            <circle className="dot" cx="40" cy="43" r="2.6" />
          </g>
        )}
      </g>
      {mood === 'working' && (
        <g>
          <rect x="15" y="42" width="34" height="19" rx="4" fill={BOT_INK} />
          <circle cx="32" cy="51.5" r="2.5" fill={BOT_SCREEN_LIGHT} />
        </g>
      )}
      {mood === 'ask' && (
        <g>
          <circle cx="53" cy="11" r="10" fill={BOT_INK} />
          <path
            d="M53 5.5v6.5M53 16v.2"
            stroke={BOT_SCREEN_LIGHT}
            strokeWidth={3}
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  )
}
