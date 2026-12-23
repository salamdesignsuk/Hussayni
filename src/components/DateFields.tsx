import React from 'react';
import { HIJRI_MONTHS, cleanDayInput } from '../utils/hijriDate';
import { t, getLanguage } from '../i18n';

interface DateFieldsProps {
  /** Day digits, e.g. "10" or "29/30". */
  day: string | undefined;
  onChangeDay: (day: string | undefined) => void;
  /** Hijri month, 1-12. */
  month: number | undefined;
  onChangeMonth: (month: number | undefined) => void;
  /** Month must be chosen (Save dialog) - highlights it while empty. */
  monthRequired?: boolean;
}

const fieldClass =
  'bg-slate-800 border rounded-lg px-3 py-2 text-sm text-white outline-none transition-colors';

/** Day (number only) + Hijri month. */
export const DateFields: React.FC<DateFieldsProps> = ({ day, onChangeDay, month, onChangeMonth, monthRequired }) => {
  const monthMissing = monthRequired && !month;
  return (
    <div className="flex items-start gap-2">
      <div className="w-20 shrink-0">
        <label className="text-[11px] font-bold text-slate-400 mb-1 block">{t('Day')}</label>
        <input
          value={day || ''}
          onChange={(e) => onChangeDay(cleanDayInput(e.target.value) || undefined)}
          inputMode="numeric"
          aria-label={t('Day')}
          placeholder="10"
          className={`${fieldClass} border-slate-700 focus:border-emerald-500 w-full text-center tabular-nums`}
        />
      </div>
      <div className="flex-1 min-w-0">
        <label className="text-[11px] font-bold text-slate-400 mb-1 block">
          {t('Month')}
          {monthRequired
            ? monthMissing && <span className="text-rose-400"> {t('(missing)')}</span>
            : ` ${t('(optional)')}`}
        </label>
        <select
          value={month || 0}
          onChange={(e) => onChangeMonth(Number(e.target.value) || undefined)}
          aria-label={t('Month')}
          className={`${fieldClass} w-full ${monthMissing ? 'border-rose-500 focus:border-rose-400' : 'border-slate-700 focus:border-emerald-500'}`}
        >
          <option value={0}>—</option>
          {HIJRI_MONTHS.map((m, i) => (
            <option key={m.label} value={i + 1}>
              {getLanguage() === 'ar' ? m.arabic : `${m.label} - ${m.arabic}`}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
