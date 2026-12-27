import file from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

/** Phần chạy nền của bản đồ. Trong app điện thoại, `vite.page.config.ts` thay file này bằng bản nằm sẵn. */
export const workerUrl = new URL(file, location.href).href
