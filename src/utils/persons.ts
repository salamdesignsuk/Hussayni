export interface DateEntry {
  date: string;        // day + month text, e.g. "17th Rabi' al-Awwal"
  eventName?: string;  // e.g. "Ashura" - only set when a specific historical name is known
}

export interface PersonEntry {
  name: string;
  birthDates?: DateEntry[];
  martyrdomDates?: DateEntry[];
}

export const PERSONS: PersonEntry[] = [
  { name: "Prophet Muhammad (ص)", birthDates: [{ date: "17th Rabi' al-Awwal" }], martyrdomDates: [{ date: "28th Safar" }] },
  { name: "Sayeda Fatima Al-Zahra (ع)", birthDates: [{ date: "20th Jumada al-Thani" }], martyrdomDates: [
    { date: "8th Rabi' al-Thani" },
    { date: "13th Jumada al-Awwal" },
    { date: "3rd Jumada al-Thani" },
  ] },
  { name: "Imam Ali ibn Abi Talib (ع)", birthDates: [{ date: "13th Rajab" }], martyrdomDates: [{ date: "21st Ramadan" }] },
  { name: "Imam Hasan al-Mujtaba (ع)", birthDates: [{ date: "15th Ramadan" }], martyrdomDates: [{ date: "28th Safar" }] },
  { name: "Imam Husayn Sayyid al-Shuhada (ع)", birthDates: [{ date: "3rd Sha'ban" }], martyrdomDates: [{ date: "10th Muharram", eventName: "Ashura" }] },
  { name: "Imam Ali Zayn al-Abidin (ع)", birthDates: [{ date: "5th Sha'ban" }], martyrdomDates: [{ date: "25th Muharram" }] },
  { name: "Imam Muhammad al-Baqir (ع)", birthDates: [{ date: "1st Rajab" }], martyrdomDates: [{ date: "7th Dhu al-Hijjah" }] },
  { name: "Imam Ja'far al-Sadiq (ع)", birthDates: [{ date: "17th Rabi' al-Awwal" }], martyrdomDates: [{ date: "25th Shawwal" }] },
  { name: "Imam Musa al-Kazim (ع)", birthDates: [{ date: "7th Safar" }], martyrdomDates: [{ date: "25th Rajab" }] },
  { name: "Imam Ali al-Rida (ع)", birthDates: [{ date: "11th Dhu al-Qa'dah" }], martyrdomDates: [{ date: "29th/30th Safar" }] },
  { name: "Imam Muhammad al-Jawad (ع)", birthDates: [{ date: "10th Rajab" }], martyrdomDates: [{ date: "29th Dhu al-Qa'dah" }] },
  { name: "Imam Ali al-Hadi (ع)", birthDates: [{ date: "2nd/5th Rajab" }], martyrdomDates: [{ date: "3rd Rajab" }] },
  { name: "Imam Hasan al-Askari (ع)", birthDates: [{ date: "8th Rabi' al-Thani" }], martyrdomDates: [{ date: "8th Rabi' al-Awwal" }] },
  { name: "Imam Muhammad al-Mahdi (عج)", birthDates: [{ date: "15th Sha'ban" }] },
];

export function getDateOptions(personName: string, occasion: 'birth' | 'martyrdom'): DateEntry[] {
  const person = PERSONS.find(p => p.name === personName);
  if (!person) return [];
  return (occasion === 'birth' ? person.birthDates : person.martyrdomDates) || [];
}
