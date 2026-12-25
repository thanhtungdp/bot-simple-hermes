import { BOT_COLORS } from '@simple/brand'
import type { Agent } from '@simple/contracts'
import { BotFace, RadioCards, TextField } from '@simple/ui-web'
import { useLocale } from '../../app/locale'

export type BotLook = Pick<Agent, 'name' | 'role' | 'color' | 'shape'>

export const NEW_LOOK: BotLook = { name: '', role: '', color: BOT_COLORS[0], shape: 'round' }
export const trimmed = ({ name, role, color, shape }: BotLook): BotLook => ({
  name: name.trim(),
  role: role.trim(),
  color,
  shape,
})

const SHAPES = [
  { value: 'round', key: 'bots.shapeRound' },
  { value: 'square', key: 'bots.shapeSquare' },
  { value: 'hex', key: 'bots.shapeHex' },
] as const

/** Tên, việc phụ trách và ngoại hình. Tạo bot và sửa bot dùng chung. */
export function BotLookFields({
  value,
  avatar,
  onChange,
}: {
  value: BotLook
  /** Đã có ảnh thì khỏi vẽ hình khối lớn ở trên. */
  avatar?: string | null
  onChange: (value: BotLook) => void
}) {
  const { t } = useLocale()
  const { name, role, color, shape } = value
  const set = (change: Partial<BotLook>) => onChange({ ...value, ...change })
  return (
    <>
      {avatar === undefined && (
        <div className="flex justify-center py-1">
          <BotFace color={color} shape={shape} size={88} />
        </div>
      )}
      <TextField
        label={t('bots.name')}
        required
        maxLength={60}
        value={name}
        onChange={(next) => set({ name: next })}
      />
      <TextField
        label={t('bots.role')}
        placeholder={t('bots.roleExample')}
        maxLength={120}
        value={role}
        onChange={(next) => set({ role: next })}
      />
      <RadioCards
        label={t('bots.shape')}
        options={SHAPES.map((item) => ({
          value: item.value,
          label: t(item.key),
          preview: <BotFace color={color} shape={item.value} size={40} />,
        }))}
        value={shape}
        onChange={(next) => set({ shape: next })}
      />
      <RadioCards
        label={t('bots.color')}
        hideLabels
        options={BOT_COLORS.map((item) => ({
          value: item as string,
          label: item,
          preview: <span className="size-8 rounded-full" style={{ background: item }} />,
        }))}
        value={color}
        onChange={(next) => set({ color: next })}
      />
    </>
  )
}
