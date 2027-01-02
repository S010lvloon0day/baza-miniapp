// Перевод интерфейса при сборке: русские строки исходников оборачиваются в __t(ключ).
// Исходники не меняются; словарь — i18n/en.json. Непереведённая строка показывается по-русски.
import ts from 'typescript'

const CYR = /[А-Яа-яЁё]/
// Экраны только для владельца и скрытые разделы остаются на русском
export const SKIP = /\/src\/(pages\/(admin|constructor)\/|pages\/(GiveawayPage|SubmitPage|TempMailPage|SkladPage)\.tsx|api\/admin\.ts|components\/(LangSwitch|SectionArt|CategoryIcon|EcoStrip|Globe)\.tsx|utils\/title\.ts|i18n\/)/
const ENT = { nbsp: '\u00a0', mdash: '—', ndash: '–', laquo: '«', raquo: '»', amp: '&', lt: '<', gt: '>', quot: '"', hellip: '…', middot: '·', rarr: '→', larr: '←', times: '×', thinsp: '\u2009' }
const decode = s => s.replace(/&(\w+);/g, (m, n) => ENT[n] ?? m).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))

// Пробелы в JSX-тексте — по правилам React
function jsxText(raw) {
  const lines = raw.split(/\r\n|\n|\r/)
  let out = ''
  let last = -1
  lines.forEach((l, i) => { if (/[^ \t]/.test(l)) last = i })
  lines.forEach((l, i) => {
    let s = l.replace(/\t/g, ' ')
    if (i !== 0) s = s.replace(/^ +/, '')
    if (i !== lines.length - 1) s = s.replace(/ +$/, '')
    if (s) { out += s; if (i !== last) out += ' ' }
  })
  return decode(out)
}

export function transform(code, file, keys) {
  if (!CYR.test(code) && !/['"]ru(-RU)?['"]/.test(code)) return null
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  let used = false
  const key = (k) => { used = true; keys?.add(k); return JSON.stringify(k) }
  const split = (s) => { const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/); return [m[1], m[2], m[3]] }
  const call = (s, args = '') => {
    const [a, k, b] = split(s)
    const c = `__t(${key(k)}${args ? `,[${args}]` : ''})`
    return a || b ? `(${JSON.stringify(a)}+${c}+${JSON.stringify(b)})` : c
  }
  const skipLiteral = (n) => {
    const p = n.parent
    return ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isLiteralTypeNode(p) || ts.isEnumMember(p) ||
      (ts.isPropertyAssignment(p) && p.name === n) || ts.isPropertySignature(p) || ts.isTaggedTemplateExpression(p) || ts.isExternalModuleReference(p)
  }
  // Возвращает новый текст узла: рекурсивно собирается из исходника с заменами внутри
  const gen = (node) => {
    const start = node.getStart(sf), end = node.end
    if (ts.isTypeNode(node) && !ts.isExpressionWithTypeArguments(node)) return code.slice(start, end)
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!skipLiteral(node)) {
        if (CYR.test(node.text)) return ts.isJsxAttribute(node.parent) ? `{${call(decode(node.text))}}` : call(node.text)
        if ((node.text === 'ru-RU' || node.text === 'ru') && ts.isCallExpression(node.parent)) { used = true; return '__loc()' }
      }
      return code.slice(start, end)
    }
    if (ts.isTemplateExpression(node) && !ts.isTaggedTemplateExpression(node.parent)) {
      const texts = [node.head.text, ...node.templateSpans.map(s => s.literal.text)]
      if (texts.some(t => CYR.test(t))) {
        const k = texts.map((t, i) => t + (i < texts.length - 1 ? `{${i}}` : '')).join('')
        return call(k, node.templateSpans.map(s => gen(s.expression)).join(','))
      }
    }
    let out = '', pos = start
    const kids = []
    ts.forEachChild(node, c => { kids.push(c) })
    kids.sort((a, b) => a.pos - b.pos)
    for (const c of kids) {
      if (ts.isJsxText(c)) {
        if (CYR.test(c.text)) {
          const t = jsxText(code.slice(c.pos, c.end))
          out += code.slice(pos, c.pos) + `{${call(t)}}`; pos = c.end
        }
        continue
      }
      const cs = c.getStart(sf)
      if (cs < pos) continue
      out += code.slice(pos, cs) + gen(c); pos = c.end
    }
    out += code.slice(pos, end)
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'plural' && node.arguments.length === 4) {
      used = true
      return `__pl(${node.arguments.map(a => gen(a)).join(',')},plural)`
    }
    return out
  }
  const body = code.slice(0, sf.getStart(sf)) + gen(sf) + code.slice(sf.end)
  return used ? `import {__t,__pl,__loc} from '/src/i18n/rt';` + body : null
}

export function i18nPlugin() {
  return {
    name: 's010-i18n', enforce: 'pre',
    transform(code, id) {
      const f = id.split('?')[0]
      if (!/\/src\/.*\.tsx?$/.test(f) || SKIP.test(f)) return null
      const r = transform(code, f)
      return r ? { code: r, map: null } : null
    },
  }
}
