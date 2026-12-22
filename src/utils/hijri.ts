// The current Hijri year, used as the default footer year. Uses the browser's Umm al-Qura
// calendar when available, with an arithmetic approximation as a fallback for engines without
// Islamic calendar support (it can be off by a few days around the new year).
const computeCurrentHijriYear = (now: Date = new Date()): string => {
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { year: 'numeric' }).formatToParts(now);
    const year = parseInt((parts.find(p => p.type === 'year')?.value || '').replace(/\D/g, ''), 10);
    if (year >= 1300 && year <= 1600) return String(year);
  } catch {
    // Fall through to the approximation below.
  }
  // Days since the Hijri epoch (16 July 622 CE) divided by the mean Islamic year length.
  const julianDay = now.getTime() / 86400000 + 2440587.5;
  return String(Math.floor((julianDay - 1948439.5) / 354.36667) + 1);
};

export const CURRENT_HIJRI_YEAR = computeCurrentHijriYear();

// The current Hijri month (1-12), used when the footer month is first turned on. 1 if the
// browser has no Islamic calendar support.
const computeCurrentHijriMonth = (now: Date = new Date()): number => {
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric' }).formatToParts(now);
    const month = parseInt((parts.find(p => p.type === 'month')?.value || '').replace(/\D/g, ''), 10);
    if (month >= 1 && month <= 12) return month;
  } catch {
    // Fall through.
  }
  return 1;
};

export const CURRENT_HIJRI_MONTH = computeCurrentHijriMonth();
