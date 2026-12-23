import { RecentDocument } from './documentModel';
import { t } from '../i18n';
import { personLabel } from './persons';

// Filter value meaning "no filter", and the value matching poems that have no value set.
export const ALL = 'all';
export const NONE = '__none__';

export interface LibraryFilters {
  occasion: string; // ALL | NONE | 'birth' | 'martyrdom'
  person: string;   // ALL | NONE | a person name
  year: string;     // ALL | NONE | a year
  poet: string;     // ALL | NONE | a poet name
}

export const EMPTY_FILTERS: LibraryFilters = { occasion: ALL, person: ALL, year: ALL, poet: ALL };

export type FilterKey = keyof LibraryFilters;
export type GroupBy = 'none' | FilterKey;

/** "Birth" / "Martyrdom" in the UI language (ولادة / استشهاد). */
export const occasionLabel = (occasion: string | undefined): string =>
  occasion === 'birth' ? t('Birth') : occasion === 'martyrdom' ? t('Martyrdom') : '';

const noneLabel = (key: FilterKey): string =>
  ({ occasion: t('No occasion'), person: t('No person'), year: t('No year'), poet: t('No poet') })[key];

/** The (trimmed) value a poem has for a filter field, or '' if unset. */
export const getPoemValue = (poem: RecentDocument, key: FilterKey): string => {
  switch (key) {
    case 'occasion': return poem.occasion || '';
    case 'person': return (poem.person || '').trim();
    case 'year': return (poem.year || '').trim();
    case 'poet': return (poem.poetName || '').trim();
  }
};

export const labelFor = (key: FilterKey, value: string): string => {
  if (!value) return noneLabel(key);
  if (key === 'occasion') return occasionLabel(value) || value;
  if (key === 'person') return personLabel(value);
  return value;
};

// Years newest first (numerically), occasions in a fixed order, names alphabetically (Arabic-aware).
const compareValues = (key: FilterKey) => (a: string, b: string): number => {
  if (key === 'year') {
    const na = parseInt(a, 10);
    const nb = parseInt(b, 10);
    if (!isNaN(na) && !isNaN(nb) && na !== nb) return nb - na;
    return b.localeCompare(a);
  }
  if (key === 'occasion') {
    const order = ['birth', 'martyrdom'];
    return order.indexOf(a) - order.indexOf(b);
  }
  return a.localeCompare(b, 'ar');
};

export interface FilterOption {
  value: string;
  label: string;
  count: number;
}

/** Options for one filter: the distinct values in use (sorted), then "No …" if any poem lacks one. */
export const getFilterOptions = (poems: RecentDocument[], key: FilterKey): FilterOption[] => {
  const counts = new Map<string, number>();
  let noneCount = 0;
  poems.forEach(p => {
    const v = getPoemValue(p, key);
    if (v) counts.set(v, (counts.get(v) || 0) + 1);
    else noneCount++;
  });
  const options: FilterOption[] = [...counts.keys()]
    .sort(compareValues(key))
    .map(v => ({ value: v, label: labelFor(key, v), count: counts.get(v) || 0 }));
  // Only offer "No …" alongside real values - on its own it filters nothing out.
  if (noneCount > 0 && options.length > 0) {
    options.push({ value: NONE, label: noneLabel(key), count: noneCount });
  }
  return options;
};

export const isFilterActive = (filters: LibraryFilters): boolean =>
  (Object.keys(filters) as FilterKey[]).some(k => filters[k] !== ALL);

/** Poems matching every active filter. */
export const applyFilters = (poems: RecentDocument[], filters: LibraryFilters): RecentDocument[] => {
  const active = (Object.keys(filters) as FilterKey[]).filter(k => filters[k] !== ALL);
  if (active.length === 0) return poems;
  return poems.filter(p =>
    active.every(k => {
      const v = getPoemValue(p, k);
      return filters[k] === NONE ? v === '' : v === filters[k];
    })
  );
};

export interface PoemGroup {
  key: string;
  label: string;
  poems: RecentDocument[];
}

/** Splits poems into labelled sections, sorted like the filter options, with unset values last. */
export const groupPoems = (poems: RecentDocument[], groupBy: GroupBy): PoemGroup[] => {
  if (groupBy === 'none') return [{ key: 'all', label: '', poems }];
  const buckets = new Map<string, RecentDocument[]>();
  poems.forEach(p => {
    const v = getPoemValue(p, groupBy);
    const bucket = buckets.get(v);
    if (bucket) bucket.push(p);
    else buckets.set(v, [p]);
  });
  const keys = [...buckets.keys()].filter(Boolean).sort(compareValues(groupBy));
  if (buckets.has('')) keys.push('');
  return keys.map(k => ({ key: k || NONE, label: labelFor(groupBy, k), poems: buckets.get(k) || [] }));
};

export const GROUP_BY_OPTIONS: { value: GroupBy; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'occasion', label: 'Occasion' },
  { value: 'person', label: 'Person' },
  { value: 'year', label: 'Year' },
  { value: 'poet', label: 'Poet' },
];
