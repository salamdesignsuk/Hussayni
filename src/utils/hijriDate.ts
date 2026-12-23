// Hijri months. A poem stores its month as a number (1-12, the `month` field) and its day
// separately as digits (the `date` field, e.g. "10" or "29/30").
import { getLanguage } from '../i18n';

export interface HijriMonth {
  /** English name. */
  label: string;
  /** Arabic name. */
  arabic: string;
}

export const HIJRI_MONTHS: HijriMonth[] = [
  { label: 'Muharram', arabic: 'محرم' },
  { label: 'Safar', arabic: 'صفر' },
  { label: "Rabi' al-Awwal", arabic: 'ربيع الأول' },
  { label: "Rabi' al-Thani", arabic: 'ربيع الثاني' },
  { label: 'Jumada al-Awwal', arabic: 'جمادى الأولى' },
  { label: 'Jumada al-Thani', arabic: 'جمادى الآخرة' },
  { label: 'Rajab', arabic: 'رجب' },
  { label: "Sha'ban", arabic: 'شعبان' },
  { label: 'Ramadan', arabic: 'رمضان' },
  { label: 'Shawwal', arabic: 'شوال' },
  { label: "Dhu al-Qa'dah", arabic: 'ذو القعدة' },
  { label: 'Dhu al-Hijjah', arabic: 'ذو الحجة' },
];

export type MonthLanguage = 'ar' | 'en';

/** The month for 1-12, or undefined. */
export const getMonth = (month: number | undefined): HijriMonth | undefined =>
  month ? HIJRI_MONTHS[month - 1] : undefined;

/** Month name for 1-12 in the UI language (Arabic or English), or '' when unset. */
export const monthLabel = (month: number | undefined): string => {
  const m = getMonth(month);
  if (!m) return '';
  return getLanguage() === 'ar' ? m.arabic : m.label;
};

export const monthName = (month: number | undefined, language: MonthLanguage): string => {
  const m = getMonth(month);
  if (!m) return '';
  return language === 'en' ? m.label : m.arabic;
};

/** Keeps what may be typed in the day box: digits, and "/" for dates like 29/30. */
export const cleanDayInput = (value: string): string => value.replace(/[^\d/]/g, '').slice(0, 7);

/** "10 Muharram" (or "10 محرم" in Arabic) - for showing a poem's day and month together. */
export const formatDayMonth = (day: string | undefined, month: number | undefined): string =>
  [day?.trim(), monthLabel(month)].filter(Boolean).join(' ');

/**
 * Text for the left footer: the month (when turned on) and the year (when set), each shown on
 * its own. An English month is wrapped in a left-to-right isolate so "Rajab 1447" isn't
 * reordered inside the right-to-left footer.
 */
export const footerLeftText = (
  year: string,
  month: number | undefined,
  showMonth: boolean | undefined,
  language: MonthLanguage = 'ar'
): string => {
  const name = showMonth ? monthName(month, language) : '';
  const text = [name, year.trim()].filter(Boolean).join(' ');
  return name && language === 'en' ? `⁦${text}⁩` : text;
};
