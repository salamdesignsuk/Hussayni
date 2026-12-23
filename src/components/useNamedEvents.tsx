import React, { useEffect, useRef, useState } from 'react';
import { NAMED_EVENTS, getDateOptions, getNamedEvent, findNamedEvent, eventLabel } from '../utils/persons';
import type { DateEntry } from '../utils/persons';
import { formatDayMonth } from '../utils/hijriDate';
import { t } from '../i18n';

type Occasion = 'birth' | 'martyrdom' | undefined;

interface NamedEventFields {
  occasion: Occasion;
  person: string | undefined;
  date: string | undefined;
  month: number | undefined;
  setOccasion: (v: Occasion) => void;
  setPerson: (v: string | undefined) => void;
  setDate: (v: string | undefined) => void;
  setMonth: (v: number | undefined) => void;
  setEventName: (v: string | undefined) => void;
}

/**
 * The lookups shared by the Save and Rename dialogs:
 * - Person + Occasion -> day and month, when that person has exactly one date for it (when there
 *   are several, e.g. Al-Zahra's martyrdom, the dialog lists them to choose from).
 * - Day + month -> the named event on that date (e.g. 20 Safar -> Arbaeen), also filling an empty
 *   Person/Occasion from the event. Only until the user picks an event themselves.
 * - Picking an event -> its day, month, Person and Occasion.
 * Opening a dialog doesn't count as a change, so a poem's saved values are kept as they are.
 */
export function useNamedEvents(f: NamedEventFields) {
  const { occasion, person, date, month } = f;
  const [eventPicked, setEventPicked] = useState(false);
  const dateOptions = occasion && person ? getDateOptions(person, occasion) : [];

  const lastLookup = useRef(date || month ? `${occasion}|${person}` : '');
  const lastEventKey = useRef(`${date}|${month}|${person}`);
  const lastDayMonth = useRef(`${date}|${month}`);

  // Person + Occasion -> day and month.
  useEffect(() => {
    const key = `${occasion}|${person}`;
    if (lastLookup.current === key) return;
    lastLookup.current = key;
    if (dateOptions.length === 1) {
      f.setDate(dateOptions[0].day);
      f.setMonth(dateOptions[0].month);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [occasion, person]);

  // Day + month (+ person) -> event.
  useEffect(() => {
    const key = `${date}|${month}|${person}`;
    if (lastEventKey.current === key) return;
    lastEventKey.current = key;
    // Only a new day/month fills in the Person - clearing the Person must not bring it straight back.
    const dayMonthChanged = lastDayMonth.current !== `${date}|${month}`;
    lastDayMonth.current = `${date}|${month}`;
    if (eventPicked) return;
    const event = findNamedEvent(date, month, person);
    f.setEventName(event?.key);
    if (event && dayMonthChanged && !person && event.person) {
      const nextOccasion = occasion || event.occasion;
      // Mark this Person/Occasion as already looked up, so it doesn't replace the date entered
      // (e.g. Imam Husayn's one martyrdom date, 10 Muharram, replacing 20 Safar).
      lastLookup.current = `${nextOccasion}|${event.person}`;
      f.setPerson(event.person);
      if (!occasion && event.occasion) f.setOccasion(event.occasion);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, month, person]);

  const applyDateOption = (option: DateEntry) => {
    f.setDate(option.day);
    f.setMonth(option.month);
  };

  const pickEvent = (key: string | undefined) => {
    setEventPicked(true);
    f.setEventName(key);
    const event = getNamedEvent(key);
    if (!event) return;
    // The event decides the whole occasion: its day, month, person and occasion (an event with
    // no birth/martyrdom, e.g. Eid al-Ghadir, clears the occasion).
    const nextPerson = event.person ?? person;
    const nextOccasion = event.occasion;
    lastLookup.current = `${nextOccasion}|${nextPerson}`;
    lastEventKey.current = `${event.day}|${event.month}|${nextPerson}`;
    lastDayMonth.current = `${event.day}|${event.month}`;
    f.setDate(event.day);
    f.setMonth(event.month);
    f.setPerson(nextPerson);
    f.setOccasion(nextOccasion);
  };

  return { dateOptions, applyDateOption, pickEvent };
}

/** The Event dropdown: "—" then the named events in calendar order. */
export const EventSelect: React.FC<{ value: string | undefined; onChange: (key: string | undefined) => void }> = ({ value, onChange }) => (
  <div>
    <label className="text-[11px] font-bold text-slate-400 mb-1 block">{t('Event (optional)')}</label>
    <select
      value={value || ''}
      onChange={(e) => onChange(e.target.value || undefined)}
      aria-label={t('Event')}
      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-emerald-500 transition-colors"
    >
      <option value="">—</option>
      {NAMED_EVENTS.map(e => (
        <option key={e.key} value={e.key}>{eventLabel(e.key)} · {formatDayMonth(e.day, e.month)}</option>
      ))}
    </select>
  </div>
);
