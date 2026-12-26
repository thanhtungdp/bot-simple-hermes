import { lookOf } from '@simple/chat-core'
import type { CellValue, Field, FileFieldType, FileInfo } from '@simple/contracts'
import { fileSize } from '@simple/i18n'
import { cx, FileIcon, Icon, Spinner } from '@simple/ui-web'
import { type DragEvent, useRef, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useOpenLoose } from '../../files/use-open-file'
import { FileThumb, isPicture } from './file-thumb'
import { useCellFiles } from './use-cell-files'

const ACCEPT = 'image/png,image/jpeg,image/gif,image/webp,image/avif,image/bmp'
const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files')

function RemoveButton({ file, onRemove }: { file: FileInfo; onRemove: () => void }) {
  const { t } = useLocale()
  return (
    <button
      type="button"
      aria-label={t('data.removeFile', { name: file.name })}
      onClick={onRemove}
      className="grid size-9 shrink-0 place-items-center text-muted hover:text-danger"
    >
      <Icon name="close" size={16} />
    </button>
  )
}

/** Các file trong một ô: bấm để xem, thêm bằng nút hoặc kéo thả, bỏ từng file. */
export function FileEditor(props: {
  field: Field
  value: CellValue | undefined
  editable: boolean
  onChange: (value: CellValue) => void
}) {
  const { t, locale } = useLocale()
  const { field, editable } = props
  const open = useOpenLoose()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const { files, progress, add, remove } = useCellFiles(props)
  const pictures = files.filter(isPicture)
  const others = files.filter((file) => !isPicture(file))
  const single = field.type === 'image'
  const addLabels = {
    file: 'data.addFiles',
    images: 'data.addImages',
    image: files.length > 0 ? 'data.replaceImage' : 'data.addImage',
  } as const
  const addLabel = t(addLabels[field.type as FileFieldType])
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: kéo thả là cách làm thêm, nút bên dưới làm được việc tương tự
    <div
      onDragOver={(event) => {
        if (!editable || !hasFiles(event)) return
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        if (!editable || !hasFiles(event)) return
        event.preventDefault()
        setOver(false)
        void add(event.dataTransfer.files)
      }}
      className={cx('flex flex-col gap-2 rounded-xl', over && 'outline-2 outline-accent')}
    >
      {pictures.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2">
          {pictures.map((file) => (
            <div key={file.id} className="relative">
              <button
                type="button"
                aria-label={t('files.open', { name: file.name })}
                onClick={() => open(file.id, files)}
                className="block w-full"
              >
                <FileThumb file={file} className="aspect-square w-full rounded-xl" />
              </button>
              {editable && (
                <span className="absolute top-1 right-1 rounded-full bg-surface/90">
                  <RemoveButton file={file} onRemove={() => remove(file.id)} />
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      {others.map((file) => (
        <div key={file.id} className="flex items-center rounded-xl bg-row">
          <button
            type="button"
            aria-label={t('files.open', { name: file.name })}
            onClick={() => open(file.id, files)}
            className="flex min-h-13 min-w-0 flex-1 items-center gap-2.5 px-2.5 text-left"
          >
            <FileIcon {...lookOf(file)} size={32} />
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-semibold" title={file.name}>
                {file.name}
              </span>
              <span className="block text-[12px] text-muted">{fileSize(file.size, locale)}</span>
            </span>
          </button>
          {editable && <RemoveButton file={file} onRemove={() => remove(file.id)} />}
        </div>
      ))}
      {editable ? (
        <button
          type="button"
          aria-label={`${field.name}: ${addLabel}`}
          disabled={progress !== null}
          onClick={() => input.current?.click()}
          className="relative flex min-h-11 items-center justify-center gap-2 overflow-hidden rounded-xl border-[1.5px] border-dashed border-field-line px-3 text-[14px] text-muted hover:border-accent hover:text-ink"
        >
          {progress === null ? (
            <>
              <Icon name="plus" size={16} />
              {addLabel}
            </>
          ) : (
            <>
              <Spinner size={16} />
              {t('data.uploading', { percent: Math.round(progress * 100) })}
            </>
          )}
        </button>
      ) : (
        files.length === 0 && <span className="flex min-h-11 items-center text-muted">–</span>
      )}
      <input
        ref={input}
        type="file"
        hidden
        multiple={!single}
        accept={field.type === 'file' ? undefined : ACCEPT}
        onChange={(event) => {
          void add([...(event.target.files ?? [])])
          event.target.value = ''
        }}
      />
    </div>
  )
}
