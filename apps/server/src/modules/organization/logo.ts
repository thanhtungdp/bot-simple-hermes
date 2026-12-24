import { putImage, redraw } from '../../platform/images'
import type { Storage } from '../../platform/storage'

const LOGO_PX = 512
/** Logo chiếm phần giữa để điện thoại cắt tròn biểu tượng mà không mất nét. */
const ICON_INNER_PX = 340
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 }

const LOGOS = 'logos'
const ICONS = 'app-icons'

/** Lưu hai bản: logo giữ nền trong suốt để hiện trong app, và biểu tượng vuông để cài lên máy. */
export async function saveLogo(storage: Storage, base64: string): Promise<string> {
  const logo = await redraw(base64, (image) =>
    image.resize(LOGO_PX, LOGO_PX, { fit: 'contain', background: CLEAR }).png(),
  )
  const id = await putImage(storage, LOGOS, logo, 'image/png')
  const margin = (LOGO_PX - ICON_INNER_PX) / 2
  const icon = await redraw(logo.toString('base64'), (image) =>
    image
      .resize(ICON_INNER_PX, ICON_INNER_PX, { fit: 'contain', background: CLEAR })
      .extend({ top: margin, bottom: margin, left: margin, right: margin, background: 'white' })
      .flatten({ background: 'white' })
      .png(),
  )
  await storage.put(`${ICONS}/${id}`, icon, icon.length, 'image/png')
  return id
}

export const readLogo = (storage: Storage, id: string, icon: boolean) =>
  storage.get(`${icon ? ICONS : LOGOS}/${id}`)

export async function deleteLogo(storage: Storage, id: string) {
  await storage.delete(`${LOGOS}/${id}`)
  await storage.delete(`${ICONS}/${id}`)
}
