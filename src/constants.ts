// Injected globals from Vite define, with safe development fallbacks
export const APP_VERSION = '2.0.0';
export const BUILD_DATE = typeof __BUILD_DATE__ !== 'undefined' ? __BUILD_DATE__ : '2026-07-16';
export const COMMIT_HASH = typeof __COMMIT_HASH__ !== 'undefined' ? __COMMIT_HASH__ : 'f0e2d1c';
export const BUILD_ENV = typeof __BUILD_ENV__ !== 'undefined' ? __BUILD_ENV__ : 'development';

// Sample poem in the recommended format: each mark (H / B / F) on its own line, its text on the
// line(s) below. (The parser still accepts the older single-line `H = text` form, so poems
// written that way keep working.)
export const DEFAULT_MARKUP = `H
بسم الله الرحمن الرحيم
B
الحمد لله رب العالمين، الرحمن الرحيم، ملك يوم الدين، إياك نعبد وإياك نستعين، اهدنا الصراط المستقيم، صراط الذين أنعمت عليهم غير المغضوب عليهم ولا الضالين.
F
سورة الفاتحة

P

H
بسم الله الرحمن الرحيم
B
قل هو الله أحد، الله الصمد، لم يلد ولم يولد، ولم يكن له كفوا أحد.
F
سورة الإخلاص

B
قل أعوذ برب الفلق، من شر ما خلق، ومن شر غاسق إذا وقب، ومن شر النفاثات في العقد، ومن شر حاسد إذا حسد.
F
سورة الفلق`;
