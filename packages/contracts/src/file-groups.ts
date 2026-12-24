/** Các nhóm file và phần mở rộng của chúng. Dùng cho hình file, và để lọc trong kho lưu trữ. */
export const FILE_GROUPS = {
  pdf: ['pdf'],
  word: ['doc', 'docx', 'odt', 'rtf', 'pages'],
  sheet: ['xls', 'xlsx', 'xlsm', 'ods', 'csv', 'tsv', 'numbers'],
  slides: ['ppt', 'pptx', 'odp', 'key'],
  text: ['txt', 'md', 'markdown', 'log', 'srt', 'vtt'],
  code: [
    ...['json', 'yml', 'yaml', 'toml', 'ini', 'xml', 'html', 'htm', 'css', 'sql', 'sh', 'py'],
    ...['js', 'ts', 'jsx', 'tsx', 'go', 'rs', 'java', 'php', 'rb', 'c', 'h', 'cpp'],
  ],
  archive: ['zip', 'rar', '7z', 'tar', 'gz', 'tgz'],
  audio: ['mp3', 'm4a', 'wav', 'ogg', 'oga', 'opus', 'flac', 'aac'],
  video: ['mp4', 'm4v', 'webm', 'mov', 'avi', 'mkv'],
  image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'heic', 'svg'],
  design: ['psd', 'ai', 'fig', 'sketch', 'xd', 'eps', 'indd', 'cdr'],
} as const

export type FileGroup = keyof typeof FILE_GROUPS

const GROUP_OF = new Map(
  Object.entries(FILE_GROUPS).flatMap(([group, extensions]) =>
    extensions.map((extension) => [extension as string, group as FileGroup] as const),
  ),
)

/** Phần mở rộng, chữ thường, không có dấu chấm. */
export const extensionOf = (name: string) => {
  const at = name.lastIndexOf('.')
  return at > 0 ? name.slice(at + 1).toLowerCase() : ''
}

export const fileGroupOf = (name: string): FileGroup | null =>
  GROUP_OF.get(extensionOf(name)) ?? null
