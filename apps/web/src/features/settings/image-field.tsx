import { describeError } from '@simple/chat-core'
import { Button, toast } from '@simple/ui-web'
import { type ReactNode, useRef, useState } from 'react'
import { useLocale } from '../../app/locale'
import { shrinkImage } from '../../lib/shrink-image'

/** Ô chọn ảnh: xem trước, đổi và bỏ. Lưu ngay khi chọn xong. */
export function ImageField(props: {
  label: string
  hint?: string
  preview: ReactNode
  maxPx: number
  hasImage: boolean
  onSave: (base64: string | null) => Promise<void>
}) {
  const { t } = useLocale()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const attempt = async (task: () => Promise<void>) => {
    setBusy(true)
    try {
      await task()
    } catch (error) {
      toast(error instanceof DOMException ? t('image.unreadable') : describeError(t, error))
    } finally {
      setBusy(false)
    }
  }
  const pick = (file: File | undefined) => {
    if (file) void attempt(async () => props.onSave(await shrinkImage(file, props.maxPx)))
  }
  return (
    <div className="flex flex-wrap items-center gap-4">
      {props.preview}
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{props.label}</p>
        {props.hint && <p className="text-sm text-muted">{props.hint}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <Button variant="secondary" loading={busy} onClick={() => input.current?.click()}>
            {t(props.hasImage ? 'image.change' : 'image.choose')}
          </Button>
          {props.hasImage && (
            <Button
              variant="quiet"
              disabled={busy}
              onClick={() => attempt(() => props.onSave(null))}
            >
              {t('image.remove')}
            </Button>
          )}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label={props.label}
        onChange={(event) => {
          pick(event.target.files?.[0])
          event.target.value = ''
        }}
      />
    </div>
  )
}
