import { requireOptionalNativeModule } from 'expo'

export interface PdfPageSize {
  width: number
  height: number
}

interface PdfModule {
  /** Kích thước từng trang. File có mật khẩu hoặc hỏng thì báo lỗi. */
  open: (uri: string) => Promise<PdfPageSize[]>
  /** Vẽ một trang ra ảnh, rộng đúng số điểm ảnh yêu cầu. Trả về địa chỉ ảnh. */
  draw: (uri: string, page: number, width: number) => Promise<string>
  close: (uri: string) => Promise<void>
}

const native = requireOptionalNativeModule<PdfModule>('SimplePdf')

/** Bản iPhone chưa có phần này, khi đó PDF mở bằng app khác. */
export const hasPdf = native !== null
export const pdf = native as PdfModule
