import { CHANNEL_GRADIENTS, CHANNEL_SOLIDS } from '@simple/brand'
import type { ChannelLook } from '@simple/contracts'
import { ChannelFace, cx } from '@simple/ui-web'
import type { ReactNode } from 'react'
import { useLocale } from '../../app/locale'

const ICONS = [
  ...['users', 'letters', '💼', '💰', '📦', '🚚', '🛒', '🏭', '🏠', '🧾', '📣', '📊'],
  ...['📅', '💡', '🛠️', '🎨', '💻', '🤝', '❤️', '⭐', '🚀', '🎉', '🔥', '🌱', '☕', '🎓'],
]
const COLORS = [
  ['channel.solid', Object.keys(CHANNEL_SOLIDS)],
  ['channel.gradient', Object.keys(CHANNEL_GRADIENTS)],
] as const

function Choice(props: {
  label: string
  checked: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      aria-pressed={props.checked}
      onClick={props.onClick}
      className={cx(
        'grid size-12 place-items-center rounded-2xl border-2',
        props.checked ? 'border-accent' : 'border-transparent hover:bg-hover',
      )}
    >
      {props.children}
    </button>
  )
}

/** Chọn icon và nền cho kênh nhóm. Chưa chọn màu thì giữ hình mặc định theo theme. */
export function ChannelLookFields({
  name,
  value,
  onChange,
}: {
  name: string
  value: ChannelLook | null
  onChange: (value: ChannelLook | null) => void
}) {
  const { t } = useLocale()
  const icon = value?.icon ?? 'users'
  const labels: Record<string, string> = {
    users: t('channel.iconUsers'),
    letters: t('channel.iconLetters'),
  }
  const shown = ICONS.includes(icon) ? ICONS : [icon, ...ICONS]
  return (
    <>
      <div className="flex justify-center">
        <ChannelFace name={name} look={value} size={84} />
      </div>
      {COLORS.map(([title, colors], index) => (
        <fieldset key={title}>
          <legend className="mb-1 text-sm font-semibold">{t(title)}</legend>
          <div className="-mx-1 flex flex-wrap">
            {index === 0 && (
              <Choice
                label={t('channel.colorDefault')}
                checked={value === null}
                onClick={() => onChange(null)}
              >
                <ChannelFace name={name} look={null} size={36} />
              </Choice>
            )}
            {colors.map((color, order) => (
              <Choice
                key={color}
                label={`${t(title)} ${order + 1}`}
                checked={value?.color === color}
                onClick={() => onChange({ icon, color })}
              >
                <ChannelFace name={name} look={{ icon, color }} size={36} />
              </Choice>
            ))}
          </div>
        </fieldset>
      ))}
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">{t('channel.icon')}</legend>
        <div className="-mx-1 flex flex-wrap">
          {shown.map((item) => (
            <Choice
              key={item}
              label={labels[item] ?? item}
              checked={icon === item}
              onClick={() => onChange({ icon: item, color: value?.color ?? 'green' })}
            >
              <ChannelFace
                name={name}
                look={{ icon: item, color: value?.color ?? 'green' }}
                size={36}
              />
            </Choice>
          ))}
        </div>
      </fieldset>
    </>
  )
}
