import { authHeaders, serverOrigin } from '../../lib/server'

/** Ảnh đã tải, giữ tới khi tắt app. */
const known = new Map<string, Promise<string>>()

const read = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })

async function download(id: string) {
  const reply = await fetch(`${serverOrigin()}/v1/avatars/${id}`, {
    headers: authHeaders(),
    credentials: 'omit',
  })
  if (!reply.ok) throw new Error(`${reply.status}`)
  return read(await reply.blob())
}

/** Ảnh đại diện để đưa vào trang sơ đồ. Tải hụt thì lần sau thử lại. */
export function faceOf(id: string): Promise<string> {
  const image = known.get(id) ?? download(id)
  known.set(id, image)
  image.catch(() => known.delete(id))
  return image
}
