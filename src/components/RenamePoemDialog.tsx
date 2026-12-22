import React, { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { PERSONS, getDateOptions } from '../utils/persons';
import { formatDayMonth } from '../utils/hijriDate';
import type { DateEntry } from '../utils/persons';
import { DateFields } from './DateFields';

interface RenamePoemDialogProps {
  docName: string;
  poetName: string;
  yearText: string;
  occasion: 'birth' | 'martyrdom' | undefined;
  person: string | undefined;
  date: string | undefined;
  month: number | undefined;
  eventName: string | undefined;
  onClose: () => void;
  onSave: (
    newName: string,
    newPoet: string,
    newYear: string,
    newOccasion: 'birth' | 'martyrdom' | undefined,
    newPerson: string | undefined,
    newDate: string | undefined,
    newMonth: number | undefined,
    newEventName: string | undefined
  ) => void;
}

// Lets a Library poem's metadata be fixed in place (rename, change poet/year/occasion/person/
// date/event) without opening it in the editor first. Unlike SaveToLibraryDialog, this edits a
// record that already exists in the library, so there's no missing-field gate - any field can be
// left blank.
export const RenamePoemDialog: React.FC<RenamePoemDialogProps> = ({
  docName,
  poetName,
  yearText,
  occasion: initialOccasion,
  person: initialPerson,
  date: initialDate,
  month: initialMonth,
  eventName: initialEventName,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(docName);
  const [poet, setPoet] = useState(poetName);
  const [year, setYear] = useState(yearText);
  const [occasion, setOccasion] = useState(initialOccasion);
  const [person, setPerson] = useState(initialPerson);
  const [date, setDate] = useState(initialDate);
  const [month, setMonth] = useState(initialMonth);
  const [eventName, setEventName] = useState(initialEventName);
  const [eventNameEdited, setEventNameEdited] = useState(false);

  const dateOptions = occasion && person ? getDateOptions(person, occasion) : [];

  // Picking a Person (with an Occasion) fills in the day and month - see SaveToLibraryDialog.
  const lastLookup = useRef(initialDate || initialMonth ? `${initialOccasion}|${initialPerson}` : '');
  useEffect(() => {
    const key = `${occasion}|${person}`;
    if (lastLookup.current === key) return;
    lastLookup.current = key;
    if (dateOptions.length === 1) {
      setDate(dateOptions[0].day);
      setMonth(dateOptions[0].month);
      if (!eventNameEdited) setEventName(dateOptions[0].eventName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [occasion, person]);

  const applyDateOption = (option: DateEntry) => {
    setDate(option.day);
    setMonth(option.month);
    setEventName(option.eventName);
    setEventNameEdited(true);
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 select-none print:hidden"
      onClick={onClose}
    >
      <div
        className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-sm p-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-extrabold text-white">Rename Poem</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer p-1">
            <X size={16} />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-[11px] font-bold text-slate-400 mb-1 block">Poem name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-lg px-3 py-2 text-sm text-white outline-none transition-colors"
              placeholder="Poem name"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-400 mb-1 block">Year</label>
            <input
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-lg px-3 py-2 text-sm text-white outline-none transition-colors"
              placeholder="Year"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-400 mb-1 block">Poet name</label>
            <input
              value={poet}
              onChange={(e) => setPoet(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-lg px-3 py-2 text-sm text-white outline-none transition-colors"
              placeholder="Poet name"
            />
          </div>

          <div className="pt-2 border-t border-slate-800 space-y-3">
            <div>
              <label className="text-[11px] font-bold text-slate-400 mb-1 block">Occasion (optional)</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOccasion(occasion === 'birth' ? undefined : 'birth')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    occasion === 'birth' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  Birth
                </button>
                <button
                  type="button"
                  onClick={() => setOccasion(occasion === 'martyrdom' ? undefined : 'martyrdom')}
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
                onChange={(e) => setPerson(e.target.value || undefined)}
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
                      key={formatDayMonth(opt.day, opt.month)}
                      type="button"
                      onClick={() => applyDateOption(opt)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        date === opt.day && month === opt.month ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {formatDayMonth(opt.day, opt.month)}{opt.eventName ? ` (${opt.eventName})` : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <DateFields day={date} onChangeDay={setDate} month={month} onChangeMonth={setMonth} />

            <div>
              <label className="text-[11px] font-bold text-slate-400 mb-1 block">Event name (optional)</label>
              <input
                value={eventName || ''}
                onChange={(e) => {
                  setEventName(e.target.value || undefined);
                  setEventNameEdited(true);
                }}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-emerald-500 transition-colors"
                placeholder="e.g. Ashura"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-5">
          <button
            onClick={onClose}
            className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold py-2.5 rounded-lg cursor-pointer transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(name, poet, year, occasion, person, date, month, eventName)}
            className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2.5 rounded-lg cursor-pointer transition-colors"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
};
