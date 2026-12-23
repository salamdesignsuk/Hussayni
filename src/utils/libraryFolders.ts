// Nested folder views for the Library: Year > Month, and Year > Occasion > Person.
import { RecentDocument } from './documentModel';
import { FilterKey, getPoemValue, labelFor } from './libraryFilters';
import { monthLabel } from './hijriDate';
import { t } from '../i18n';

export type FolderBy = 'none' | 'year-month' | 'year-occasion-person';

export const FOLDER_BY_OPTIONS: { value: FolderBy; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'year-month', label: 'Year › Month' },
  { value: 'year-occasion-person', label: 'Year › Occasion › Person' },
];

type FolderLevel = FilterKey | 'month';

const LEVELS: Record<Exclude<FolderBy, 'none'>, FolderLevel[]> = {
  'year-month': ['year', 'month'],
  'year-occasion-person': ['year', 'occasion', 'person'],
};

const valueAt = (poem: RecentDocument, level: FolderLevel): string => {
  if (level === 'month') {
    return poem.month ? String(poem.month) : '';
  }
  return getPoemValue(poem, level);
};

const labelAt = (level: FolderLevel, value: string): string => {
  if (level === 'month') return value ? monthLabel(Number(value)) : t('No month');
  return labelFor(level, value);
};

// Years newest first, months in calendar order, occasions birth then martyrdom, names A-Z (Arabic).
const compareAt = (level: FolderLevel) => (a: string, b: string): number => {
  if (level === 'year') {
    const na = parseInt(a, 10), nb = parseInt(b, 10);
    if (!isNaN(na) && !isNaN(nb) && na !== nb) return nb - na;
    return b.localeCompare(a);
  }
  if (level === 'month') return Number(a) - Number(b);
  if (level === 'occasion') return ['birth', 'martyrdom'].indexOf(a) - ['birth', 'martyrdom'].indexOf(b);
  return a.localeCompare(b, 'ar');
};

// The Library's default order (lists, groups and folders): by the date of the poem's occasion -
// month in calendar order, then day ("29/30" counts as 29). Poems without a month or day go after
// those with one; ties keep the incoming order (the sort is stable).
const occasionDayNumber = (poem: RecentDocument): number => {
  const day = parseInt(poem.date || '', 10);
  return isNaN(day) ? Infinity : day;
};
export const compareByOccasionDate = (a: RecentDocument, b: RecentDocument): number =>
  (a.month || 13) - (b.month || 13) || occasionDayNumber(a) - occasionDayNumber(b) || 0;

export const sortByOccasionDate = (poems: RecentDocument[]): RecentDocument[] =>
  [...poems].sort(compareByOccasionDate);

export interface FolderNode {
  /** Unique path key, e.g. "1447/1" - used to remember which folders are open. */
  path: string;
  label: string;
  /** Total poems in this folder and all its subfolders. */
  count: number;
  depth: number;
  children: FolderNode[];
  /** Poems directly in this folder - only set on the deepest level. */
  poems: RecentDocument[];
}

/** Builds the folder tree for a folder view. Unset values go in a "No …" folder, sorted last. */
export const buildFolderTree = (poems: RecentDocument[], folderBy: Exclude<FolderBy, 'none'>): FolderNode[] => {
  const levels = LEVELS[folderBy];
  const build = (items: RecentDocument[], depth: number, parentPath: string): FolderNode[] => {
    const level = levels[depth];
    const buckets = new Map<string, RecentDocument[]>();
    items.forEach(p => {
      const v = valueAt(p, level);
      const bucket = buckets.get(v);
      if (bucket) bucket.push(p);
      else buckets.set(v, [p]);
    });
    const keys = [...buckets.keys()].filter(Boolean).sort(compareAt(level));
    if (buckets.has('')) keys.push('');
    const isLeaf = depth === levels.length - 1;
    return keys.map(k => {
      const bucket = buckets.get(k) || [];
      const path = `${parentPath}${parentPath ? '/' : ''}${k || '__none__'}`;
      return {
        path,
        label: labelAt(level, k),
        count: bucket.length,
        depth,
        children: isLeaf ? [] : build(bucket, depth + 1, path),
        poems: isLeaf ? sortByOccasionDate(bucket) : [],
      };
    });
  };
  return build(poems, 0, '');
};
