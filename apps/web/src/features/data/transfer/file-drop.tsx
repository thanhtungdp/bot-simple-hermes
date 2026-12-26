import { cx, Icon, Spinner } from '@simple/ui-web'
import { type DragEvent, useRef, useState } from 'react'
import { useLocale } from '../../../app/locale'

const ACCEPT = '.xlsx,.csv,.tsv,.txt,text/csv'

/** Ô chọn file: bấm vào hoặc kéo file thả vào. */
export function FileDrop(props: { busy: boolean; onFile: (file: File) => void }) {
  const { t } = useLocale()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const pick = (files: FileList | null) => {
    if (files?.[0]) props.onFile(files[0])
  }
  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setOver(false)
    pick(event.dataTransfer.files)
  }
  return (
    <>
      <button
        type="button"
        disabled={props.busy}
        onClick={() => input.current?.click()}
        onDragOver={(event) => {
          event.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cx(
          'flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed px-6 text-center',
          over ? 'border-accent bg-hover' : 'border-field-line hover:bg-hover',
        )}
      >
        <span className="text-accent">
          {props.busy ? <Spinner size={32} /> : <Icon name="upload" size={32} />}
        </span>
        <span className="font-semibold">
          {t(props.busy ? 'data.importReading' : 'data.importPick')}
        </span>
        <span className="text-[13px] text-muted">{t('data.importPickHint')}</span>
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept={ACCEPT}
        onChange={(event) => {
          pick(event.target.files)
          event.target.value = ''
        }}
      />
    </>
  )
}
