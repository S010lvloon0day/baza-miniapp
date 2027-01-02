import { EN, setLang } from '../i18n/rt'

/** Переключатель языка в профиле. Пока английская версия не открыта всем, виден только админу и тем, кто уже на английском. */
export default function LangSwitch({ admin }: { admin?: boolean }) {
  const open = (window as unknown as { __LANG_OPEN?: boolean }).__LANG_OPEN
  if (!open && !admin && !EN) return null
  const b = (l: 'ru' | 'en', t: string) => (
    <button onClick={() => { if ((l === 'en') !== EN) setLang(l) }} aria-pressed={(l === 'en') === EN}
      className={`h-10 flex-1 rounded-[12px] text-[14px] font-semibold ${(l === 'en') === EN ? 'bg-white/10 text-white' : 'text-gray'}`}>{t}</button>
  )
  return (
    <div className="mx-4 mt-5 mb-2">
      <div className="text-[12.5px] text-gray mb-2">{'Язык / Language'}</div>
      <div className="flex gap-1 p-1 rounded-[16px] bg-white/5">{b('ru', 'Русский')}{b('en', 'English')}</div>
    </div>
  )
}
