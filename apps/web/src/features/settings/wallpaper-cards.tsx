import { themeById, WALLPAPERS, wallpaperById } from '@simple/brand'
import { RadioCards, WallpaperPreview } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { useDark } from '../../app/use-dark'

const INHERIT = 'inherit'

export function WallpaperCards({
  value,
  inherit = false,
  onChange,
}: {
  value: string | null
  /** Có thêm lựa chọn theo hình nền chung, trả về `null`. */
  inherit?: boolean
  onChange: (next: string | null) => void
}) {
  const { t, locale } = useLocale()
  const me = useMe()
  const theme = themeById(me.theme, useDark())
  const options = WALLPAPERS.map((item) => ({
    value: item.id as string,
    label: item.name[locale],
    preview: <WallpaperPreview wallpaper={item} theme={theme} />,
  }))
  const common = {
    value: INHERIT,
    label: t('wallpaper.inherit'),
    preview: <WallpaperPreview wallpaper={wallpaperById(me.wallpaper)} theme={theme} />,
  }
  return (
    <RadioCards
      label={t('wallpaper.title')}
      hideLegend
      columns="fit"
      value={value === null && inherit ? INHERIT : wallpaperById(value).id}
      options={inherit ? [common, ...options] : options}
      onChange={(next) => onChange(next === INHERIT ? null : next)}
    />
  )
}
