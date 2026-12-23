import { getLanguage } from '../i18n';

export interface DateEntry {
  day: string;         // day digits, e.g. "17" or "29/30"
  month: number;       // Hijri month 1-12 (see HIJRI_MONTHS in hijriDate.ts)
  eventName?: string;  // a NAMED_EVENTS key (e.g. "ashura"), attached by getDateOptions
}

// Named events - the only values a poem's `eventName` can hold (an enum in both RxDB and
// Appwrite). The key is what's stored; the label (English) / arabic is what's shown.
export interface NamedEvent {
  key: string;
  label: string;
  arabic: string;
  day: string;
  month: number;
  person?: string;
  occasion?: 'birth' | 'martyrdom';
}

const HUSAYN = "Imam Husayn Sayyid al-Shuhada (ع)";
const PROPHET = "Prophet Muhammad (ص)";
const ZAHRA = "Sayeda Fatima Al-Zahra (ع)";

// In calendar order (the order of the Event dropdown).
export const NAMED_EVENTS: NamedEvent[] = [
  { key: 'ashura', label: 'Ashura', arabic: 'عاشوراء', day: '10', month: 1, person: HUSAYN, occasion: 'martyrdom' },
  { key: 'arbaeen', label: 'Arbaeen', arabic: 'الأربعين', day: '20', month: 2, person: HUSAYN, occasion: 'martyrdom' },
  { key: 'mawlid-al-nabi', label: 'Mawlid al-Nabi', arabic: 'المولد النبوي', day: '17', month: 3, person: PROPHET, occasion: 'birth' },
  { key: 'fatimiyah-1', label: 'Al-Fatimiyah 1', arabic: 'الفاطمية الأولى', day: '8', month: 4, person: ZAHRA, occasion: 'martyrdom' },
  { key: 'fatimiyah-2', label: 'Al-Fatimiyah 2', arabic: 'الفاطمية الثانية', day: '13', month: 5, person: ZAHRA, occasion: 'martyrdom' },
  { key: 'fatimiyah-3', label: 'Al-Fatimiyah 3', arabic: 'الفاطمية الثالثة', day: '3', month: 6, person: ZAHRA, occasion: 'martyrdom' },
  { key: 'mabath', label: "Mab'ath", arabic: 'المبعث النبوي', day: '27', month: 7, person: PROPHET },
  { key: 'nisf-shaban', label: "Nisf Sha'ban", arabic: 'النصف من شعبان', day: '15', month: 8, person: "Imam Muhammad al-Mahdi (عج)", occasion: 'birth' },
  { key: 'eid-al-ghadir', label: 'Eid al-Ghadir', arabic: 'عيد الغدير', day: '18', month: 12, person: "Imam Ali ibn Abi Talib (ع)" },
];

export const EVENT_KEYS: string[] = NAMED_EVENTS.map(e => e.key);

export const getNamedEvent = (key: string | undefined): NamedEvent | undefined =>
  key ? NAMED_EVENTS.find(e => e.key === key) : undefined;

/** The event's name in the UI language, or '' for an unknown key. */
export const eventLabel = (key: string | undefined): string => {
  const event = getNamedEvent(key);
  if (!event) return '';
  return getLanguage() === 'ar' ? event.arabic : event.label;
};

/** The event on this day and month - only one of this person's events when a person is given. */
export const findNamedEvent = (day: string | undefined, month: number | undefined, person?: string): NamedEvent | undefined =>
  day && month
    ? NAMED_EVENTS.find(e => e.day === day && e.month === month && (!person || e.person === person))
    : undefined;

export interface PersonEntry {
  /** English name - also the value stored on a poem (`person`). */
  name: string;
  /** Arabic name, shown when the UI is in Arabic. */
  arabic: string;
  birthDates?: DateEntry[];
  martyrdomDates?: DateEntry[];
}

// Months: 1 Muharram, 2 Safar, 3 Rabi' al-Awwal, 4 Rabi' al-Thani, 5 Jumada al-Awwal,
// 6 Jumada al-Thani, 7 Rajab, 8 Sha'ban, 9 Ramadan, 10 Shawwal, 11 Dhu al-Qa'dah, 12 Dhu al-Hijjah.
export const PERSONS: PersonEntry[] = [
  { name: "Prophet Muhammad (ص)", arabic: 'النبي محمد (ص)', birthDates: [{ day: '17', month: 3 }], martyrdomDates: [{ day: '28', month: 2 }] },
  { name: "Sayeda Fatima Al-Zahra (ع)", arabic: 'السيدة فاطمة الزهراء (ع)', birthDates: [{ day: '20', month: 6 }], martyrdomDates: [
    { day: '8', month: 4 },
    { day: '13', month: 5 },
    { day: '3', month: 6 },
  ] },
  { name: "Imam Ali ibn Abi Talib (ع)", arabic: 'الإمام علي بن أبي طالب (ع)', birthDates: [{ day: '13', month: 7 }], martyrdomDates: [{ day: '21', month: 9 }] },
  { name: "Imam Hasan al-Mujtaba (ع)", arabic: 'الإمام الحسن المجتبى (ع)', birthDates: [{ day: '15', month: 9 }], martyrdomDates: [{ day: '28', month: 2 }] },
  { name: "Imam Husayn Sayyid al-Shuhada (ع)", arabic: 'الإمام الحسين سيد الشهداء (ع)', birthDates: [{ day: '3', month: 8 }], martyrdomDates: [{ day: '10', month: 1 }] },
  { name: "Imam Ali Zayn al-Abidin (ع)", arabic: 'الإمام علي زين العابدين (ع)', birthDates: [{ day: '5', month: 8 }], martyrdomDates: [{ day: '25', month: 1 }] },
  { name: "Imam Muhammad al-Baqir (ع)", arabic: 'الإمام محمد الباقر (ع)', birthDates: [{ day: '1', month: 7 }], martyrdomDates: [{ day: '7', month: 12 }] },
  { name: "Imam Ja'far al-Sadiq (ع)", arabic: 'الإمام جعفر الصادق (ع)', birthDates: [{ day: '17', month: 3 }], martyrdomDates: [{ day: '25', month: 10 }] },
  { name: "Imam Musa al-Kazim (ع)", arabic: 'الإمام موسى الكاظم (ع)', birthDates: [{ day: '7', month: 2 }], martyrdomDates: [{ day: '25', month: 7 }] },
  { name: "Imam Ali al-Rida (ع)", arabic: 'الإمام علي الرضا (ع)', birthDates: [{ day: '11', month: 11 }], martyrdomDates: [{ day: '29/30', month: 2 }] },
  { name: "Imam Muhammad al-Jawad (ع)", arabic: 'الإمام محمد الجواد (ع)', birthDates: [{ day: '10', month: 7 }], martyrdomDates: [{ day: '29', month: 11 }] },
  { name: "Imam Ali al-Hadi (ع)", arabic: 'الإمام علي الهادي (ع)', birthDates: [{ day: '2/5', month: 7 }], martyrdomDates: [{ day: '3', month: 7 }] },
  { name: "Imam Hasan al-Askari (ع)", arabic: 'الإمام الحسن العسكري (ع)', birthDates: [{ day: '8', month: 4 }], martyrdomDates: [{ day: '8', month: 3 }] },
  { name: "Imam Muhammad al-Mahdi (عج)", arabic: 'الإمام محمد المهدي (عج)', birthDates: [{ day: '15', month: 8 }] },
];

/** A stored person name, shown in the UI language (the Arabic name when the UI is Arabic). */
export const personLabel = (name: string | undefined): string => {
  if (!name) return '';
  if (getLanguage() !== 'ar') return name;
  return PERSONS.find(p => p.name === name)?.arabic ?? name;
};

export function getDateOptions(personName: string, occasion: 'birth' | 'martyrdom'): DateEntry[] {
  const person = PERSONS.find(p => p.name === personName);
  if (!person) return [];
  const dates = (occasion === 'birth' ? person.birthDates : person.martyrdomDates) || [];
  return dates.map(d => {
    const event = findNamedEvent(d.day, d.month, person.name);
    return event ? { ...d, eventName: event.key } : d;
  });
}
