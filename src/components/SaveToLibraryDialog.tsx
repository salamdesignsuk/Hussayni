import { t } from '../i18n';
import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Minus, Plus, X } from 'lucide-react';
import { PERSONS, eventLabel, personLabel } from '../utils/persons';
import { formatDayMonth } from '../utils/hijriDate';
import { DateFields } from './DateFields';
import { useNamedEvents, EventSelect } from './useNamedEvents';
import { CURRENT_HIJRI_YEAR } from '../utils/hijri';

const stepBtn =
  'w-8 h-8 shrink-0 rounded-full bg-slate-900 hover:bg-slate-700 active:scale-90 active:bg-emerald-500 active:text-slate-950 text-white flex items-center justify-center transition-all cursor-pointer border border-slate-700/80';

interface SaveToLibraryDialogProps {
  docName: string;
  onChangeName: (v: string) => void;
  poetName: string;
  onChangePoet: (v: string) => void;
  yearText: string;
  onChangeYear: (v: string) => void;
  occasion: 'birth' | 'martyrdom' | undefined;
  onChangeOccasion: (v: 'birth' | 'martyrdom' | undefined) => void;
  person: string | undefined;
  onChangePerson: (v: string | undefined) => void;
  date: string | undefined;
  onChangeDate: (v: string | undefined) => void;
  month: number | undefined;
  onChangeMonth: (v: number | undefined) => void;
  eventName: string | undefined;
  onChangeEventName: (v: string | undefined) => void;
  onClose: () => void;
  onSaveDraft: () => void;
  onSaveComplete: () => void;
}

export const SaveToLibraryDialog: React.FC<SaveToLibraryDialogProps> = ({
  docName,
  onChangeName,
  poetName,
  onChangePoet,
  yearText,
  onChangeYear,
  occasion,
  onChangeOccasion,
  person,
  onChangePerson,
  date,
  onChangeDate,
  month,
  onChangeMonth,
  eventName,
  onChangeEventName,
  onClose,
  onSaveDraft,
  onSaveComplete,
}) => {
  const [error, setError] = useState('');
  const nameMissing = !docName.trim();
  const yearMissing = !yearText.trim();
  const poetMissing = !poetName.trim();
  const monthMissing = !month;

  // Person/date/event lookups (e.g. 20 Safar -> Arbaeen, Imam Husayn) - see useNamedEvents.
  const { dateOptions, applyDateOption, pickEvent } = useNamedEvents({
    occasion, person, date, month,
    setOccasion: onChangeOccasion,
    setPerson: onChangePerson,
    setDate: onChangeDate,
    setMonth: onChangeMonth,
    setEventName: onChangeEventName,
  });

  const handleSaveClick = () => {
    if (nameMissing) { setError(t('Please add missing name')); return; }
    if (yearMissing) { setError(t('Please add missing year')); return; }
    if (poetMissing) { setError(t('Please add missing poet')); return; }
    if (monthMissing) { setError(t('Please add missing month')); return; }
    setError('');
    onSaveComplete();
  };

  // Same range and reset behaviour as the footer year stepper.
  const changeYear = (delta: number) => {
    const numericYear = parseInt(yearText) || parseInt(CURRENT_HIJRI_YEAR);
    onChangeYear(Math.min(1600, Math.max(1300, numericYear + delta)).toString());
  };

  const fieldClass = (missing: boolean) =>
    `w-full bg-slate-800 border rounded-lg px-3 py-2 text-sm text-white outline-none transition-colors ${
      missing ? 'border-rose-500 focus:border-rose-400' : 'border-slate-700 focus:border-emerald-500'
    }`;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 select-none print:hidden"
    >
      {/* No close on background tap - only the close button closes it, so a stray tap can't lose what was typed. */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 12 }}
        transition={{ type: 'spring', damping: 25, stiffness: 350 }}
        className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-sm p-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-extrabold text-white">{t('Save to Library')}</h3>
          <button
            onClick={onClose}
            aria-label={t('Close')}
            title={t('Close')}
            className="w-8 h-8 shrink-0 rounded-full bg-slate-950 hover:bg-slate-700 active:scale-90 text-white flex items-center justify-center transition-all cursor-pointer border border-slate-700/80"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-[11px] font-bold text-slate-400 mb-1 block">
              {t('Poem name')}{nameMissing && <span className="text-rose-400"> {t('(missing)')}</span>}
            </label>
            <input
              value={docName}
              onChange={(e) => onChangeName(e.target.value)}
              className={fieldClass(nameMissing)}
              placeholder={t('Poem name')}
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-400 mb-1 block">
              {t('Poet')}{poetMissing && <span className="text-rose-400"> {t('(missing)')}</span>}
            </label>
            <input
              value={poetName}
              onChange={(e) => onChangePoet(e.target.value)}
              className={fieldClass(poetMissing)}
              placeholder={t('Poet')}
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-400 mb-1 block">
              {t('Year')}{yearMissing && <span className="text-rose-400"> {t('(missing)')}</span>}
            </label>
            <div className={`flex items-center gap-2 bg-slate-800 border rounded-lg p-1 ${yearMissing ? 'border-rose-500' : 'border-slate-700'}`}>
              <button type="button" onClick={() => changeYear(-1)} className={stepBtn} title={t('Previous year')} aria-label={t('Previous year')}>
                <Minus size={14} />
              </button>
              <button
                type="button"
                onClick={() => onChangeYear(CURRENT_HIJRI_YEAR)}
                className={`flex-1 py-1 text-center text-sm font-black tabular-nums cursor-pointer rounded-md hover:bg-slate-700/60 transition-colors ${
                  yearMissing ? 'text-slate-500' : 'text-emerald-400'
                }`}
                title={t('Reset to current year ({year})', { year: CURRENT_HIJRI_YEAR })}
              >
                {yearMissing ? t('Set year') : yearText}
              </button>
              <button type="button" onClick={() => changeYear(1)} className={stepBtn} title={t('Next year')} aria-label={t('Next year')}>
                <Plus size={14} />
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800 space-y-3">
            <div>
              <label className="text-[11px] font-bold text-slate-400 mb-1 block">{t('Occasion (optional)')}</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onChangeOccasion(occasion === 'birth' ? undefined : 'birth')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    occasion === 'birth' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {t('Birth')}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeOccasion(occasion === 'martyrdom' ? undefined : 'martyrdom')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    occasion === 'martyrdom' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {t('Martyrdom')}
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-400 mb-1 block">{t('Person (optional)')}</label>
              <select
                value={person || ''}
                onChange={(e) => onChangePerson(e.target.value || undefined)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-emerald-500 transition-colors"
              >
                <option value="">—</option>
                {PERSONS.map(p => (
                  <option key={p.name} value={p.name}>{personLabel(p.name)}</option>
                ))}
              </select>
            </div>

            {dateOptions.length > 1 && (
              <div>
                <label className="text-[11px] font-bold text-slate-400 mb-1 block">
                  {t('Multiple recorded dates - choose one')}
                </label>
                <div className="space-y-1.5">
                  {dateOptions.map((opt) => (
                    <button
                      key={formatDayMonth(opt.day, opt.month)}
                      type="button"
                      onClick={() => applyDateOption(opt)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        date === opt.day && month === opt.month ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {formatDayMonth(opt.day, opt.month)}{opt.eventName ? ` (${eventLabel(opt.eventName)})` : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <DateFields day={date} onChangeDay={onChangeDate} month={month} onChangeMonth={onChangeMonth} monthRequired />

            <EventSelect value={eventName} onChange={pickEvent} />
          </div>
        </div>

        {error && <p className="text-rose-400 text-xs font-semibold mt-3">{error}</p>}

        <div className="flex items-center gap-2 mt-5">
          <button
            onClick={onSaveDraft}
            className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold py-2.5 rounded-lg cursor-pointer transition-colors"
          >
            {t('Save as Draft')}
          </button>
          <button
            onClick={handleSaveClick}
            className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2.5 rounded-lg cursor-pointer transition-colors"
          >
            {t('Save')}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
