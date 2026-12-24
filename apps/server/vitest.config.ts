import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globalSetup: './test/global-setup.ts',
    fileParallelism: false,
    testTimeout: 15_000,
    // Máy kiểm tra tự động có lúc chậm khi vừa khởi động cơ sở dữ liệu.
    hookTimeout: 30_000,
  },
})
