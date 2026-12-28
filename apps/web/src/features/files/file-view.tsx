import type { FileKind } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { Component, lazy, type ReactNode, Suspense } from 'react'
import { ImageView } from './image-view'
import { Loading } from './loading'
import { MediaView, NoView } from './simple-views'
import type { ZoomProps } from './zoom'

const PdfView = lazy(() => import('./pdf-view'))
const SheetView = lazy(() => import('./sheet-view'))
const TextView = lazy(() => import('./text-view'))

/** Bảng tính phải đọc cả file mới xem được, lớn quá thì điện thoại hết bộ nhớ. */
const MAX_SHEET = 30 * 1024 * 1024

function View({ file, kind, ...zoom }: ZoomProps & { file: FileInfo; kind: FileKind }) {
  if (kind === 'image') return <ImageView file={file} {...zoom} />
  if (kind === 'pdf') return <PdfView file={file} {...zoom} />
  if (kind === 'sheet') {
    return file.size > MAX_SHEET ? (
      <NoView file={file} reason="tooBig" />
    ) : (
      <SheetView file={file} />
    )
  }
  if (kind === 'text' || kind === 'markdown') return <TextView file={file} kind={kind} />
  if (kind === 'audio' || kind === 'video') return <MediaView file={file} kind={kind} />
  return <NoView file={file} reason="noViewer" />
}

class ViewerBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** Nội dung của một file. File hỏng thì báo và cho tải về, không làm sập cả trang. */
export function FileView(props: ZoomProps & { file: FileInfo; kind: FileKind }) {
  const { file } = props
  return (
    <ViewerBoundary key={file.id} fallback={<NoView file={file} reason="broken" />}>
      <Suspense fallback={<Loading />}>
        <View {...props} />
      </Suspense>
    </ViewerBoundary>
  )
}
