import { type SQL, sql } from 'drizzle-orm'

/** Tên tắt của bảng đang được hỏi. Chỉ công thức tính cho chính bảng này mới gom trước được. */
const MAIN = 't.'

/**
 * Lọc hay sắp xếp theo cột tính từ bảng khác phải biết giá trị ở mọi dòng. Tính riêng từng dòng thì
 * bảng 100.000 dòng mất hơn 10 giây, nên phần đi qua bảng khác được gom một lượt rồi nối vào.
 */
export class Lift {
  private readonly parts = new Map<object, { name: string; read: (only?: SQL) => SQL }>()

  get size() {
    return this.parts.size
  }

  /** `part` là chỗ đi qua bảng khác trong công thức. Dùng lại nhiều lần cũng chỉ gom một lần. */
  add(part: object, read: (only?: SQL) => SQL): string {
    const known = this.parts.get(part)
    if (known) return known.name
    const name = `h${this.parts.size + 1}`
    this.parts.set(part, { name, read })
    return name
  }

  /** `only` là câu tìm các dòng còn lại sau những điều kiện nhẹ, để không gom cho cả bảng. */
  joins(only?: SQL): SQL {
    const joins = [...this.parts.values()].map(({ name, read }) => {
      const alias = sql.raw(name)
      return sql`left join (${read(only)}) ${alias} on ${alias}.id = t.id`
    })
    return sql.join(joins, sql` `)
  }
}

let current: Lift | undefined

/** Dựng câu lệnh trong `build` thì các công thức gom phần đi qua bảng khác vào `lift`. */
export function lifting<T>(lift: Lift, build: () => T): T {
  const before = current
  current = lift
  try {
    return build()
  } finally {
    current = before
  }
}

export const liftFor = (own: string) => (own === MAIN ? current : undefined)
