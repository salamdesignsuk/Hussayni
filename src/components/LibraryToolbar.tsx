import React from 'react';
import { List, LayoutGrid, X, ChevronDown, CalendarHeart, User, Calendar, Feather, Layers, Folder, type LucideIcon } from 'lucide-react';
import { FolderBy, FOLDER_BY_OPTIONS } from '../utils/libraryFolders';
import { RecentDocument } from '../utils/documentModel';
import {
  ALL,
  FilterKey,
  GroupBy,
  GROUP_BY_OPTIONS,
  LibraryFilters,
  getFilterOptions,
  isFilterActive,
} from '../utils/libraryFilters';
import { t } from '../i18n';

export type LibraryViewMode = 'list' | 'cards';

interface LibraryToolbarProps {
  /** All poems in the current tab - filter options are built from these. */
  poems: RecentDocument[];
  filters: LibraryFilters;
  onChangeFilters: (filters: LibraryFilters) => void;
  groupBy: GroupBy;
  onChangeGroupBy: (groupBy: GroupBy) => void;
  /** Nested folder view - mutually exclusive with groupBy (the screen resets the other). */
  folderBy: FolderBy;
  onChangeFolderBy: (folderBy: FolderBy) => void;
  viewMode: LibraryViewMode;
  onChangeViewMode: (mode: LibraryViewMode) => void;
}

const FILTERS: { key: FilterKey; label: string; icon: LucideIcon }[] = [
  { key: 'occasion', label: 'Occasion', icon: CalendarHeart },
  { key: 'person', label: 'Person', icon: User },
  { key: 'year', label: 'Year', icon: Calendar },
  { key: 'poet', label: 'Poet', icon: Feather },
];

interface ChipSelectProps {
  ariaLabel: string;
  icon: LucideIcon;
  /** Text shown on the chip (the label, or the chosen value when active). */
  text: string;
  active: boolean;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}

// A compact chip with the real <select> laid invisibly over it. The select keeps the global
// form-control font size from index.css (16px on phones, so iOS doesn't zoom in on focus) and
// still opens the native picker, while what's drawn is a small 12px chip.
// On phones an unused chip is just its icon (a round button); once it's set, it widens to show
// the chosen value so you can still see what's being filtered.
const ChipSelect: React.FC<ChipSelectProps> = ({ ariaLabel, icon: Icon, text, active, value, onChange, children }) => (
  <div
    title={active ? `${ariaLabel}: ${text}` : ariaLabel}
    className={`relative h-8 shrink-0 flex items-center justify-center gap-1.5 rounded-full border text-xs font-semibold transition-colors focus-within:ring-2 focus-within:ring-emerald-500/30 ${
      active ? 'pl-2.5 pr-2' : 'w-8 sm:w-auto sm:pl-2.5 sm:pr-2'
    } ${
      active
        ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
    }`}
  >
    <Icon size={active ? 12 : 14} className={`shrink-0 sm:w-3 sm:h-3 ${active ? 'text-emerald-600' : 'text-slate-500 sm:text-slate-400'}`} />
    <bdi className={`max-w-[110px] sm:max-w-[130px] truncate ${active ? '' : 'hidden sm:inline'}`}>{text}</bdi>
    <ChevronDown size={12} className={`shrink-0 ${active ? 'text-emerald-600 hidden sm:block' : 'text-slate-400 hidden sm:block'}`} />
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer appearance-none"
    >
      {children}
    </select>
  </div>
);

export const LibraryToolbar: React.FC<LibraryToolbarProps> = ({
  poems,
  filters,
  onChangeFilters,
  groupBy,
  onChangeGroupBy,
  folderBy,
  onChangeFolderBy,
  viewMode,
  onChangeViewMode,
}) => {
  const anyActive = isFilterActive(filters);
  const groupLabel = t(GROUP_BY_OPTIONS.find(o => o.value === groupBy)?.label ?? 'None');
  const folderLabel = t(FOLDER_BY_OPTIONS.find(o => o.value === folderBy)?.label ?? 'Folders');

  return (
    <div className="flex items-center gap-2 px-3 sm:px-4 py-2.5 border-b border-slate-200 bg-slate-50/80 select-none">
      {/* Phones: one row that scrolls sideways, its right edge faded to hint there's more (the
          end padding lets the last chip scroll clear of the fade). Wider screens: wraps, Group
          pushed right. */}
      <div className="flex-1 min-w-0 flex items-center gap-2 overflow-x-auto pr-6 [mask-image:linear-gradient(to_right,black_calc(100%-28px),transparent)] sm:pr-0 sm:[mask-image:none] sm:overflow-visible sm:flex-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* Filters - each hidden when no poem in this tab has a value for it */}
        {FILTERS.map(({ key, label: labelEn, icon }) => {
          const label = t(labelEn);
          const options = getFilterOptions(poems, key);
          // Keep an active filter visible even if its options vanished, so it can be cleared.
          if (options.length === 0 && filters[key] === ALL) return null;
          const active = filters[key] !== ALL;
          const chosen = options.find(o => o.value === filters[key])?.label ?? filters[key];
          return (
            <ChipSelect
              key={key}
              ariaLabel={t('Filter by {name}', { name: label })}
              icon={icon}
              text={active ? chosen : label}
              active={active}
              value={filters[key]}
              onChange={(v) => onChangeFilters({ ...filters, [key]: v })}
            >
              <option value={ALL}>{t('{name}: All', { name: label })}</option>
              {options.map(o => (
                <option key={o.value} value={o.value}>
                  {o.label} ({o.count})
                </option>
              ))}
            </ChipSelect>
          );
        })}

        {anyActive && (
          <button
            type="button"
            onClick={() => onChangeFilters({ occasion: ALL, person: ALL, year: ALL, poet: ALL })}
            title={t('Clear filters')}
            aria-label={t('Clear filters')}
            className="h-8 w-8 sm:w-auto shrink-0 sm:px-2.5 rounded-full text-xs font-bold text-slate-500 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center gap-1 cursor-pointer transition-colors"
          >
            <X size={14} className="sm:w-3 sm:h-3" />
            <span className="hidden sm:inline">{t('Clear')}</span>
          </button>
        )}

        <div className="h-5 w-px bg-slate-200 shrink-0 sm:hidden" />

        <div className="shrink-0 sm:ml-auto flex items-center gap-2">
          <ChipSelect
            ariaLabel={t('Folders')}
            icon={Folder}
            text={folderBy === 'none' ? t('Folders') : folderLabel}
            active={folderBy !== 'none'}
            value={folderBy}
            onChange={(v) => onChangeFolderBy(v as FolderBy)}
          >
            {FOLDER_BY_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.value === 'none' ? t('No folders') : t(o.label)}</option>
            ))}
          </ChipSelect>
          <ChipSelect
            ariaLabel={t('Group by')}
            icon={Layers}
            text={groupBy === 'none' ? t('Group') : t('Group: {name}', { name: groupLabel })}
            active={groupBy !== 'none'}
            value={groupBy}
            onChange={(v) => onChangeGroupBy(v as GroupBy)}
          >
            {GROUP_BY_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{t(o.label)}</option>
            ))}
          </ChipSelect>
        </div>
      </div>

      {/* View mode - always visible, outside the scrolling row */}
      <div className="shrink-0 flex items-center bg-white border border-slate-200 rounded-lg p-0.5" role="group" aria-label={t('View mode')}>
        {([
          { mode: 'list', icon: List, title: 'List view' },
          { mode: 'cards', icon: LayoutGrid, title: 'Card view' },
        ] as const).map(({ mode, icon: Icon, title }) => (
          <button
            key={mode}
            type="button"
            onClick={() => onChangeViewMode(mode)}
            title={t(title)}
            aria-pressed={viewMode === mode}
            className={`w-7 h-7 rounded-md flex items-center justify-center cursor-pointer transition-colors ${
              viewMode === mode ? 'bg-emerald-500 text-white' : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            <Icon size={14} />
          </button>
        ))}
      </div>
    </div>
  );
};
