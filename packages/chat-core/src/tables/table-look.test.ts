import { describe, expect, it } from 'vitest'
import { tableLook } from './table-look'

const icon = (name: string) => tableLook({ id: 'a', name, look: null }).icon

describe('icon của bảng', () => {
  it('đoán theo tên, có dấu hay không đều được', () => {
    expect(icon('Khách hàng')).toBe('users')
    expect(icon('don hang')).toBe('cart')
    expect(icon('Mẻ xay xát')).toBe('factory')
    expect(icon('Nguyên liệu')).toBe('layers')
    expect(icon('Receivables')).toBe('bill')
  })

  it('đã chọn thì giữ đúng, tên lạ thì dùng icon chung', () => {
    const look = { icon: 'star', color: 'pink' } as const
    expect(tableLook({ id: 'a', name: 'Khách hàng', look })).toBe(look)
    expect(icon('Xyz')).toBe('table')
  })
})
