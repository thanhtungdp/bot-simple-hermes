/**
 * Chặn ba việc mà bộ kiểm tra cú pháp không biết:
 *  1. File mã quá 500 dòng.
 *  2. Gọi tắt vào ruột module khác, gọi vòng tròn giữa các module, hoặc `kernel` gọi ngược lên module.
 *  3. Mã màu viết thẳng ngoài gói brand.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'

const MAX_LINES = 500
const CODE = /\.(ts|tsx|js|mjs|cjs|css|sql|sh)$/
const GENERATED = [/^packages\/db\/migrations\//]
const MODULE = /^(apps\/[^/]+\/src\/modules)\/([^/]+)\//
const LOWER_LAYERS = /^apps\/server\/src\/(kernel|platform)\//
const COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?|oklch)\(/i
const COLOR_FREE = /^(apps\/(web|mobile)|packages\/(ui-web|ui-native))\/.*\.(ts|tsx|css)$/

const errors = []
const moduleGraph = new Map()

const listFiles = () =>
  execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter((file) => CODE.test(file) && !GENERATED.some((rule) => rule.test(file)))
    .filter((file) => existsSync(file) && statSync(file).isFile())

const localImports = (source) =>
  [...source.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)].map((match) => match[1])

function checkImport(file, specifier) {
  const target = normalize(join(dirname(file), specifier))
  const to = MODULE.exec(`${target}/`)
  if (!to) return
  const [, root, name] = to

  if (LOWER_LAYERS.test(file)) {
    errors.push(`${file}: tầng nền không được gọi lên module ${name}`)
    return
  }
  const from = MODULE.exec(file)
  if (from?.[2] === name && from[1] === root) return
  const entry = `${root}/${name}`
  if (target !== entry && target !== `${entry}/index`) {
    errors.push(`${file}: chỉ được gọi module ${name} qua index.ts, đang gọi ${specifier}`)
  }
  if (from) {
    const edges = moduleGraph.get(from[2]) ?? new Set()
    moduleGraph.set(from[2], edges.add(name))
  }
}

function findCycle() {
  const done = new Set()
  const walk = (name, path) => {
    if (path.includes(name)) return [...path.slice(path.indexOf(name)), name]
    if (done.has(name)) return undefined
    for (const next of moduleGraph.get(name) ?? []) {
      const cycle = walk(next, [...path, name])
      if (cycle) return cycle
    }
    done.add(name)
    return undefined
  }
  for (const name of moduleGraph.keys()) {
    const cycle = walk(name, [])
    if (cycle) return cycle
  }
  return undefined
}

const files = listFiles()
for (const file of files) {
  const source = readFileSync(file, 'utf8')
  const lines = source.replace(/\n$/, '').split('\n')
  if (lines.length > MAX_LINES) errors.push(`${file}: ${lines.length} dòng, tối đa ${MAX_LINES}`)
  if (COLOR_FREE.test(file)) {
    const line = lines.findIndex((text) => COLOR.test(text))
    if (line >= 0) errors.push(`${file}:${line + 1}: mã màu phải nằm trong packages/brand`)
  }
  for (const specifier of localImports(source)) checkImport(file, specifier)
}

const cycle = findCycle()
if (cycle) errors.push(`Các module gọi vòng tròn: ${cycle.join(' -> ')}`)

if (errors.length > 0) {
  console.error(errors.map((error) => `✗ ${error}`).join('\n'))
  process.exit(1)
}
console.log(`Cấu trúc mã đạt (${files.length} file)`)
