import { uuidv7 } from '@simple/db'
import { expect, it } from 'vitest'

it('mã tạo liền nhau luôn tăng dần và không trùng', () => {
  const ids = Array.from({ length: 20_000 }, uuidv7)
  expect([...ids].sort()).toEqual(ids)
  expect(new Set(ids).size).toBe(ids.length)
  expect(ids[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
})
