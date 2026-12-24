/** Thu nhỏ ngay trên máy để gửi nhanh. Máy chủ vẫn tự kiểm tra và vẽ lại. */
export async function shrinkImage(file: File, maxPx: number): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(() => loadAsElement(file))
  const fit = maxPx / Math.max(bitmap.width, bitmap.height)
  // SVG phóng to vẫn nét, ảnh thường thì không.
  const scale = file.type === 'image/svg+xml' ? fit : Math.min(1, fit)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/png').split(',')[1] ?? ''
}

/** Logo thường là SVG, loại mà `createImageBitmap` không đọc. */
async function loadAsElement(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } finally {
    // Ảnh đã giải mã xong, vẽ ra canvas ngay sau đó vẫn dùng được.
    setTimeout(() => URL.revokeObjectURL(url), 1_000)
  }
}
