import { putImage, redraw } from './images'
import type { Storage } from './storage'

const AVATAR_PX = 256
const FOLDER = 'avatars'

/** Ảnh đại diện của người, bot và kênh nhóm nằm chung một chỗ. Đổi ảnh là đổi mã. */
export async function saveAvatar(storage: Storage, base64: string): Promise<string> {
  const data = await redraw(base64, (image) =>
    image.resize(AVATAR_PX, AVATAR_PX, { fit: 'cover' }).webp({ quality: 82 }),
  )
  return putImage(storage, FOLDER, data, 'image/webp')
}

export const readAvatar = (storage: Storage, id: string) => storage.get(`${FOLDER}/${id}`)

const deleteAvatar = (storage: Storage, id: string) => storage.delete(`${FOLDER}/${id}`)

/**
 * Lưu ảnh mới, `null` là bỏ ảnh, `undefined` là giữ nguyên. `save` ghi mã ảnh vào bảng, xong mới xóa
 * ảnh cũ nên ghi hỏng thì ảnh cũ vẫn còn.
 */
export async function replaceAvatar<T>(
  storage: Storage,
  change: { from: string | null; to: string | null | undefined },
  save: (avatar: string | null) => Promise<T>,
): Promise<T> {
  const { from, to } = change
  const avatar = to ? await saveAvatar(storage, to) : to === null ? null : from
  const saved = await save(avatar)
  if (from && from !== avatar) await deleteAvatar(storage, from)
  return saved
}
