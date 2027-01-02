// node i18n/extract.mjs — собрать ключи, показать непереведённые (i18n/missing.json)
import fs from 'node:fs'
import path from 'node:path'
import { transform, SKIP } from './transform.mjs'
import ts from 'typescript'
const root = path.resolve(import.meta.dirname, '..')
const by = {}
const all = new Set()
const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
  const p = path.join(d, e.name)
  if (e.isDirectory()) return walk(p)
  if (!/\.tsx?$/.test(p) || SKIP.test(p)) return
  const keys = new Set()
  const r = transform(fs.readFileSync(p, 'utf8'), p, keys)
  if (r) {
    const bad = ts.createSourceFile(p, r, 99, true, p.endsWith('x') ? 4 : 3).parseDiagnostics
    if (bad.length) console.log('SYNTAX', p, bad[0].messageText, r.slice(bad[0].start - 80, bad[0].start + 80))
  }
  const fresh = [...keys].filter(k => !all.has(k)); fresh.forEach(k => all.add(k))
  if (fresh.length) by[path.relative(root + '/src', p)] = fresh
})
walk(root + '/src')
const f = root + '/i18n/en.json'
const en = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}
const miss = {}
let n = 0, ch = 0
for (const k in by) { const m = by[k].filter(x => !(x in en)); if (m.length) { miss[k] = m; n += m.length; ch += m.join('').length } }
fs.writeFileSync(root + '/i18n/missing.json', JSON.stringify(miss, null, 1))
console.log('keys', all.size, 'missing', n, 'chars', ch)
for (const k in miss) console.log(k, miss[k].length, miss[k].join('').length)
