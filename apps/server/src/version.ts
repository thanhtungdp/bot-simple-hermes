import manifest from '../package.json' with { type: 'json' }

/** Lấy thẳng từ package.json, để trang Hệ thống và bản sao lưu luôn ghi đúng bản đang chạy. */
export const VERSION = manifest.version
