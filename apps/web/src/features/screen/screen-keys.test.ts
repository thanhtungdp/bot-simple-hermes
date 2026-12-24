import { expect, it } from 'vitest'
import { KEYS, keysOf } from './screen-keys'

it('đổi chữ tiếng Việt thành phím, kể cả chữ gõ dạng tách dấu', () => {
  expect(keysOf('aé')).toEqual([0x61, 0xe9])
  expect(keysOf('ệ'.normalize('NFD'))).toEqual([0x1000000 + 0x1ec7])
  expect(keysOf('a\n😀')).toEqual([0x61, KEYS.Enter, 0x1000000 + 0x1f600])
})
