import code from 'maplibre-gl/dist/maplibre-gl-worker.mjs?raw'

/** Trang nhúng không có máy chủ để tải thêm file, nên phần chạy nền nằm sẵn trong trang. */
export const workerUrl = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
