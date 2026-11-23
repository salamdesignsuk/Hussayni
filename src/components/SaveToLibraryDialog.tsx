import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import { PERSONS, getDateOptions } from '../utils/persons';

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
  eventName,
  onChangeEventName,
  onClose,
  onSaveDraft,
  onSaveComplete,
}) => {
  const [error, setError] = useState('');
  const [dateEdited, setDateEdited] = useState(false);
  const [eventNameEdited, setEventNameEdited] = useState(false);

  const nameMissing = !docName.trim();
  const yearMissing = !yearText.trim();
  const poetMissing = !poetName.trim();

  const dateOptions = occasion && person ? getDateOptions(person, occasion) : [];

  // Auto-fill Date/Event name from the Occasion+Person lookup, but only while the user hasn't
  // manually edited either - and only when there's exactly one matching date (when there are
  // several, e.g. Al-Zahra's martyrdom, the user picks one from the list below instead).
  useEffect(() => {
    if (dateOptions.length === 1) {
      if (!dateEdited) onChangeDate(dateOptions[0].date);
      if (!eventNameEdited) onChangeEventName(dateOptions[0].eventName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [occasion, person]);

  const applyDateOption = (option: { date: string; eventName?: string }) => {
    onChangeDate(option.date);
    onChangeEventName(option.eventName);
    setDateEdited(true);
    setEventNameEdited(true);
  };

  const handleSaveClick = () => {
    if (nameMissing) { setError('Please add missing name'); return; }
    if (yearMissing) { setError('Please add missing year'); return; }
    if (poetMissing) { setError('Please add missing poet'); return; }
    setError('');
    onSaveComplete();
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
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 12 }}
        transition={{ type: 'spring', damping: 25, stiffness: 350 }}
        className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-sm p-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-extrabold text-white">Save to Library</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer p-1">
            <X size={16} />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-[11px] font-bold text-slate-400 mb-1 block">
              Poem name{nameMissing && <span className="text-rose-400"> (missing)</span>}
            </label>
            <input
              value={docName}
              onChange={(e) => onChangeName(e.target.value)}
              className={fieldClass(nameMissing)}
              placeholder="Poem name"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-400 mb-1 block">
              Poet{poetMissing && <span className="text-rose-400"> (missing)</span>}
            </label>
            <input
              value={poetName}
              onChange={(e) => onChangePoet(e.target.value)}
              className={fieldClass(poetMissing)}
              placeholder="Poet"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-400 mb-1 block">
              Year{yearMissing && <span className="text-rose-400"> (missing)</span>}
            </label>
            <input
              value={yearText}
              onChange={(e) => onChangeYear(e.target.value)}
              className={fieldClass(yearMissing)}
              placeholder="Year"
            />
          </div>

          <div className="pt-2 border-t border-slate-800 space-y-3">
            <div>
              <label className="text-[11px] font-bold text-slate-400 mb-1 block">Occasion (optional)</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onChangeOccasion(occasion === 'birth' ? undefined : 'birth')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    occasion === 'birth' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  Birth
                </button>
                <button
                  type="button"
                  onClick={() => onChangeOccasion(occasion === 'martyrdom' ? undefined : 'martyrdom')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    occasion === 'martyrdom' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  Martyrdom
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-400 mb-1 block">Person (optional)</label>
              <select
                value={person || ''}
                onChange={(e) => onChangePerson(e.target.value || undefined)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-emerald-500 transition-colors"
              >
                <option value="">—</option>
                {PERSONS.map(p => (
                  <option key={p.name} value={p.name}>{p.name}</option>
                ))}
              </select>
            </div>

            {dateOptions.length > 1 && (
              <div>
                <label className="text-[11px] font-bold text-slate-400 mb-1 block">
                  Multiple recorded dates - choose one
                </label>
                <div className="space-y-1.5">
                  {dateOptions.map((opt) => (
                    <button
                      key={opt.date}
                      type="button"
                      onClick={() => applyDateOption(opt)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        date === opt.date ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {opt.date}{opt.eventName ? ` (${opt.eventName})` : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="text-[11px] font-bold text-slate-400 mb-1 block">Date (optional)</label>
              <input
                value={date || ''}
                onChange={(e) => {
                  onChangeDate(e.target.value || undefined);
                  setDateEdited(true);
                }}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-emerald-500 transition-colors"
                placeholder="e.g. 17th Rabi' al-Awwal"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-400 mb-1 block">Event name (optional)</label>
              <input
                value={eventName || ''}
                onChange={(e) => {
                  onChangeEventName(e.target.value || undefined);
                  setEventNameEdited(true);
                }}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-emerald-500 transition-colors"
                placeholder="e.g. Ashura"
              />
            </div>
          </div>
        </div>

        {error && <p className="text-rose-400 text-xs font-semibold mt-3">{error}</p>}

        <div className="flex items-center gap-2 mt-5">
          <button
            onClick={onSaveDraft}
            className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold py-2.5 rounded-lg cursor-pointer transition-colors"
          >
            Save as Draft
          </button>
          <button
            onClick={handleSaveClick}
            className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2.5 rounded-lg cursor-pointer transition-colors"
          >
            Save
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
