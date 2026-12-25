import { DEFAULT_READING, TEXT_FONTS } from '@simple/brand'
import { api, describeError } from '@simple/chat-core'
import type { Reading } from '@simple/contracts'
import { RadioCards, Switch, toast } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useMe, useSession } from '../../app/session'
import { Card } from './card'

const SIZES = [15, 17, 20, 24] as const

function Sample() {
  const { t } = useLocale()
  const bubble = 'max-w-[84%] rounded-bubble border border-bubble-edge px-3.5 py-2.5'
  return (
    <div className="reading wall-sample z-10 mb-6 flex min-h-44 flex-col justify-center gap-2.5 rounded-3xl p-4 [@media(max-width:599px)_and_(min-height:560px)]:sticky [@media(max-width:599px)_and_(min-height:560px)]:top-2">
      <p className={`${bubble} self-start rounded-tl-md bg-bubble-them`}>{t('text.sampleThem')}</p>
      <p className={`${bubble} bubble-me self-end rounded-tr-md`}>{t('text.sampleMe')}</p>
    </div>
  )
}

const Labelled = ({ title, hint }: { title: string; hint: string }) => (
  <span>
    <span className="block font-semibold">{title}</span>
    <span className="block text-sm text-muted">{hint}</span>
  </span>
)

/** Kiểu chữ của cả app, cùng cỡ và độ rõ của tin nhắn. */
export function TextCard() {
  const { t } = useLocale()
  // Hồ sơ lưu sẵn trên máy từ bản cũ chưa có mục này.
  const { reading = DEFAULT_READING } = useMe()
  const { patch } = useSession()
  /** Đổi ngay để thấy kết quả, lưu không được thì trả lại như cũ. */
  const change = async (part: Partial<Reading>) => {
    const next = { ...reading, ...part }
    patch({ reading: next })
    try {
      await api.setReading(next)
    } catch (error) {
      patch({ reading })
      toast(describeError(t, error))
    }
  }
  return (
    <Card title={t('text.title')}>
      <p className="mb-4 text-sm text-muted">{t('text.hint')}</p>
      <Sample />
      <div className="flex flex-col gap-6">
        <RadioCards
          label={t('text.size')}
          value={String(reading.size)}
          onChange={(value) => {
            const size = SIZES.find((item) => String(item) === value)
            if (size) void change({ size })
          }}
          columns={4}
          options={SIZES.map((size) => ({
            value: String(size),
            label: t(`text.size${size}`),
            preview: (
              <span
                aria-hidden="true"
                className="grid h-9 place-items-center font-bold"
                style={{ fontSize: size }}
              >
                Aa
              </span>
            ),
          }))}
        />
        <RadioCards
          label={t('text.font')}
          value={reading.font}
          onChange={(font) => void change({ font })}
          columns={2}
          options={TEXT_FONTS.map(({ id, name, family }) => ({
            value: id,
            label: name ?? t('text.fontSystem'),
            preview: (
              <span
                aria-hidden="true"
                className="grid h-9 place-items-center text-lg font-semibold"
                style={{ fontFamily: family }}
              >
                Tiếng Việt
              </span>
            ),
          }))}
        />
        <div className="flex flex-col gap-3">
          <Switch
            label={<Labelled title={t('text.bold')} hint={t('text.boldHint')} />}
            checked={reading.bold}
            onChange={(bold) => void change({ bold })}
          />
          <Switch
            label={<Labelled title={t('text.clear')} hint={t('text.clearHint')} />}
            checked={reading.clear}
            onChange={(clear) => void change({ clear })}
          />
        </div>
      </div>
    </Card>
  )
}
