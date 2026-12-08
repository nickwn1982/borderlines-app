import zhTW from './zh-TW.json';
import en from './en.json';

export interface LocaleMeta {
  label: string;
  ttsLang: string;
  dir: 'ltr' | 'rtl';
  code?: string;
}
export type LocalePack = { meta: LocaleMeta } & Record<string, any>;

const builtIn: Record<string, LocalePack> = { 'zh-TW': zhTW as LocalePack, en: en as LocalePack };
const CUSTOM_KEY = 'borderlines.customLocales';
const CURRENT_KEY = 'borderlines.locale';

function loadCustom(): Record<string, LocalePack> {
  try {
    return JSON.parse(localStorage.getItem(CUSTOM_KEY) || '{}');
  } catch {
    return {};
  }
}

let locales: Record<string, LocalePack> = { ...builtIn, ...loadCustom() };
let current = (() => {
  try {
    const c = localStorage.getItem(CURRENT_KEY);
    if (c && locales[c]) return c;
  } catch {
    /* 無 storage */
  }
  if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('zh')) return 'zh-TW';
  return typeof navigator === 'undefined' ? 'zh-TW' : 'en';
})();

const listeners = new Set<() => void>();
export function subscribeLocale(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const emit = () => listeners.forEach((l) => l());

export function getLocale() {
  return current;
}
export function listLocales(): { code: string; label: string }[] {
  return Object.entries(locales).map(([code, p]) => ({ code, label: p.meta.label }));
}
export function localeMeta(code = current): LocaleMeta {
  return locales[code]?.meta ?? builtIn.en.meta;
}

export function setLocale(code: string) {
  if (!locales[code]) return;
  current = code;
  try {
    localStorage.setItem(CURRENT_KEY, code);
  } catch {
    /* ignore */
  }
  applyDir();
  emit();
}

export function applyDir() {
  if (typeof document === 'undefined') return;
  const m = localeMeta();
  document.documentElement.dir = m.dir === 'rtl' ? 'rtl' : 'ltr';
  document.documentElement.lang = current;
}

/** 匯入自訂語言包：缺少的鍵會退回英文 */
export function importLocale(json: string): string {
  const pack = JSON.parse(json) as LocalePack;
  if (!pack?.meta?.label || !pack.meta.ttsLang) throw new Error('meta.label / meta.ttsLang required');
  const code = pack.meta.code || pack.meta.ttsLang;
  pack.meta.dir = pack.meta.dir === 'rtl' ? 'rtl' : 'ltr';
  locales = { ...locales, [code]: pack };
  const custom = loadCustom();
  custom[code] = pack;
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(custom));
  } catch {
    /* ignore */
  }
  setLocale(code);
  return code;
}

function lookup(pack: LocalePack | undefined, path: string): any {
  if (!pack) return undefined;
  return path.split('.').reduce<any>((o, k) => (o == null ? undefined : o[k]), pack);
}

export function raw(path: string, code = current): any {
  return lookup(locales[code], path) ?? lookup(builtIn.en, path);
}

/** 翻譯並代入變數；變數值以 @ 開頭時視為語系路徑再翻譯一次 */
export function t(path: string, vars?: Record<string, string | number>, code = current): string {
  const s = raw(path, code);
  if (typeof s !== 'string') return path;
  return interpolate(s, vars, code);
}

export function interpolate(s: string, vars?: Record<string, string | number>, code = current): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (_, k) => {
    const v = vars[k];
    if (v === undefined) return `{${k}}`;
    if (typeof v === 'string' && v.startsWith('@')) return t(v.slice(1), undefined, code);
    return String(v);
  });
}
