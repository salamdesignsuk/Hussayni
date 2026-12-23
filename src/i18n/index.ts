// UI language (Settings > Language). Text only: switching to Arabic translates the interface's
// words but keeps the layout as it is (no right-to-left mirroring).
//
// Usage: t('Save to Library') - the English text is the key, and English is the fallback for
// anything not yet in the Arabic table (src/i18n/ar.ts). Placeholders: t('{n} poems', { n: 3 }).
//
// The language lives in this module (set by App on every render from the preference), so plain
// helpers outside React - Library labels, folder names, toasts - can translate too. Components
// re-render with App when the language changes; memoised values that hold text must list
// getLanguage() among their dependencies.
import { AR } from './ar';

export type Lang = 'en' | 'ar';

let current: Lang = 'en';

export const setLanguage = (lang: Lang | undefined): void => {
  current = lang === 'ar' ? 'ar' : 'en';
};

export const getLanguage = (): Lang => current;

const missing = new Set<string>();

export function t(text: string, params?: Record<string, string | number>): string {
  let out = text;
  if (current === 'ar') {
    const ar = AR[text];
    if (ar !== undefined) out = ar;
    else if (import.meta.env.DEV && !missing.has(text)) {
      missing.add(text);
      console.warn(`[i18n] missing Arabic for: ${JSON.stringify(text)}`);
    }
  }
  return params ? out.replace(/\{(\w+)\}/g, (_, k) => (k in params ? String(params[k]) : `{${k}}`)) : out;
}

/**
 * Same as t(), for an English word that needs a different Arabic word in one place: looks up
 * "context::text" first (e.g. tc('size', 'Footer') - the footer-size control - is "حجم الخط").
 */
export function tc(context: string, text: string): string {
  if (current === 'ar') {
    const ar = AR[`${context}::${text}`];
    if (ar !== undefined) return ar;
  }
  return t(text);
}

/**
 * Compilation-log messages are made in English by the parser/paginator; translated when shown,
 * so switching language updates them without recompiling. The one message with a number in it
 * is matched by pattern.
 */
export function translateLogMessage(message: string): string {
  const minFont = /^Line exceeds the printable area width at the minimum allowed font size \((\d+) pt\)\.$/.exec(message);
  if (minFont) return t('Line exceeds the printable area width at the minimum allowed font size ({n} pt).', { n: minFont[1] });
  return t(message);
}

// Arabic counted nouns change form by number: 1 (singular), 2 (dual), 3-10 (plural), 11+ (singular
// accusative). Forms: [one, two, few, many].
type ArForms = [string, string, string, string];
const arCount = (n: number, [one, two, few, many]: ArForms): string =>
  n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`;

const COUNT_FORMS: Record<'day' | 'hour' | 'minute' | 'error', { en: string; ar: ArForms }> = {
  day: { en: 'day', ar: ['يوم واحد', 'يومان', 'أيام', 'يومًا'] },
  hour: { en: 'hour', ar: ['ساعة واحدة', 'ساعتان', 'ساعات', 'ساعة'] },
  minute: { en: 'minute', ar: ['دقيقة واحدة', 'دقيقتان', 'دقائق', 'دقيقة'] },
  error: { en: 'error', ar: ['خطأ واحد', 'خطآن', 'أخطاء', 'خطأ'] },
};

/** "3 days" / "3 أيام". */
export function countLabel(n: number, unit: keyof typeof COUNT_FORMS): string {
  const forms = COUNT_FORMS[unit];
  return current === 'ar' ? arCount(n, forms.ar) : `${n} ${forms.en}${n === 1 ? '' : 's'}`;
}

export const dayCountLabel = (n: number): string => countLabel(n, 'day');
