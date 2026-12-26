/**
 * So hai bản mô tả API và báo những thay đổi làm hỏng bên đang dùng.
 * Cách dùng: node scripts/check-openapi.mjs <bản cũ> <bản mới>
 */
import { readFileSync } from 'node:fs'

const [oldFile, newFile] = process.argv.slice(2)
if (!oldFile || !newFile) throw new Error('Cần hai file OpenAPI')
const before = JSON.parse(readFileSync(oldFile, 'utf8'))
const after = JSON.parse(readFileSync(newFile, 'utf8'))
const errors = []

const jsonOf = (part) => part?.content?.['application/json']?.schema
const typeOf = (schema) => JSON.stringify(schema?.type ?? schema?.anyOf?.map((s) => s.type) ?? null)

function compareInput(where, a = {}, b = {}) {
  const known = new Set(a.required)
  for (const name of b.required ?? []) {
    if (!known.has(name)) errors.push(`${where}: trường ${name} trở thành bắt buộc`)
  }
  for (const [name, schema] of Object.entries(a.properties ?? {})) {
    const next = b.properties?.[name]
    if (!next) errors.push(`${where}: không còn nhận trường ${name}`)
    else if (typeOf(schema) !== typeOf(next)) errors.push(`${where}: trường ${name} đổi kiểu`)
  }
}

function compareOutput(where, a = {}, b = {}) {
  if (typeOf(a) !== typeOf(b)) errors.push(`${where}: kết quả đổi kiểu`)
  if (a.items) compareOutput(`${where}[]`, a.items, b.items)
  for (const [name, schema] of Object.entries(a.properties ?? {})) {
    const next = b.properties?.[name]
    if (!next) errors.push(`${where}: kết quả mất trường ${name}`)
    else compareOutput(`${where}.${name}`, schema, next)
  }
}

const parametersAsSchema = (parameters = []) => ({
  required: parameters.filter((p) => p.required).map((p) => p.name),
  properties: Object.fromEntries(parameters.map((p) => [p.name, p.schema ?? jsonOf(p)])),
})

for (const [path, methods] of Object.entries(before.paths)) {
  for (const [method, op] of Object.entries(methods)) {
    const next = after.paths[path]?.[method]
    const where = `${method.toUpperCase()} ${path}`
    if (!next) {
      errors.push(`${where}: bị bỏ`)
      continue
    }
    compareInput(where, parametersAsSchema(op.parameters), parametersAsSchema(next.parameters))
    compareInput(where, jsonOf(op.requestBody), jsonOf(next.requestBody))
    compareOutput(where, jsonOf(op.responses[200]), jsonOf(next.responses[200]))
  }
}

if (errors.length > 0) {
  console.error('Thay đổi API làm hỏng bên đang dùng:')
  console.error(errors.map((error) => `✗ ${error}`).join('\n'))
  process.exit(1)
}
console.log('API vẫn tương thích')
