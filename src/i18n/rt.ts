// Английская версия: словарь window.__EN подключает index.html ещё до приложения
const D = (window as unknown as { __EN?: Record<string, string> }).__EN
export const EN = !!D
export function __t(k: string, a?: unknown[]): string {
  const s = D ? D[k] ?? k : k
  return a ? s.replace(/\{(\d+)\}/g, (m, i) => (+i < a.length ? String(a[+i]) : m)) : s
}
export function __pl(n: number, a: string, b: string, c: string, f: (n: number, a: string, b: string, c: string) => string): string {
  return EN ? (Math.abs(n) === 1 ? a : c) : f(n, a, b, c)
}
export const __loc = () => (EN ? 'en-US' : 'ru-RU')
/** Русские названия разделов: по ним подбираются обложки и значки. */
const RU = new Map<string, string>()
export const regTitle = (en: string, ru: string) => { RU.set(en, ru) }
export const origTitle = (t: string) => RU.get(t) ?? t
export function setLang(l: 'ru' | 'en') {
  try { localStorage.setItem('lang', l) } catch { /* */ }
  const u = new URL(location.href); u.searchParams.delete('lang')
  location.replace(u.toString()); setTimeout(() => location.reload(), 60)
}
