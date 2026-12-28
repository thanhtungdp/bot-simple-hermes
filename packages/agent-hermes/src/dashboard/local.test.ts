import { expect, it } from 'vitest'
import { grantFor } from './local'

it('xin đúng loại vé cho từng lời gọi', () => {
  expect(grantFor('/api/profiles', 'GET')).toBe('native-http')
  expect(grantFor('/api/profiles', 'POST', { name: 'kho' })).toBe('native-profile-create')
  expect(grantFor('/api/profiles/kho', 'DELETE')).toBe('native-profile-registry kho')
  expect(grantFor('/api/profiles/kho/soul', 'PUT')).toBe('native-http kho')
  expect(grantFor('/api/skills?profile=kho', 'GET')).toBe('native-http kho')
  expect(grantFor('/api/model/set', 'POST', { profile: 'kho' })).toBe('native-http kho')
})
