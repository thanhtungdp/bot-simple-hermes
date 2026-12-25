import type { FileInfo } from '@simple/contracts'

/** File trên máy người dùng. App điện thoại đọc thẳng từ đĩa theo `uri`, không nạp vào bộ nhớ. */
export type FileSource = Blob | { uri: string; type: string; size: number }

/** Không tới được máy chủ. Khác với việc máy chủ từ chối, lỗi này được phép tự thử lại. */
export class NetworkError extends Error {
  override name = 'NetworkError'
}

export interface UploadReply {
  status: number
  body: FileInfo | undefined
}

export interface Transport {
  /** Rỗng khi app nằm cùng địa chỉ với máy chủ. */
  origin: string
  headers: () => Record<string, string>
  /** App điện thoại tự giữ cookie đăng nhập, nên cần xem từng câu trả lời. */
  send: (url: string, init: RequestInit) => Promise<Response>
  upload: (
    url: string,
    file: FileSource,
    headers: Record<string, string>,
    onProgress: (part: number) => void,
  ) => Promise<UploadReply>
}

/** Dùng XMLHttpRequest vì `fetch` chưa báo được đã tải lên bao nhiêu. */
const uploadBlob: Transport['upload'] = (url, file, headers, onProgress) =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', url)
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value)
    xhr.responseType = 'json'
    xhr.upload.onprogress = ({ loaded, total }) => onProgress(total ? loaded / total : 0)
    xhr.onerror = () => reject(new NetworkError('network'))
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.response })
    xhr.send(file as Blob)
  })

export const transport: Transport = {
  origin: '',
  headers: () => ({}),
  send: (url, init) => fetch(url, init),
  upload: uploadBlob,
}

/** App điện thoại khai báo máy chủ và cách gửi của riêng nó. */
export const configureTransport = (change: Partial<Transport>) => {
  Object.assign(transport, change)
}
