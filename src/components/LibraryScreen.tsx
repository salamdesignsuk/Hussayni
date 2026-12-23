import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { FileText, MoreVertical, Eye, ExternalLink, Download, FileDown, Pencil, Trash2, RotateCcw, XCircle, X, ChevronRight, Folder as FolderIcon, FolderOpen } from 'lucide-react';
import { FolderBy, FolderNode, buildFolderTree, sortByOccasionDate } from '../utils/libraryFolders';
import { formatDayMonth } from '../utils/hijriDate';
import { eventLabel, personLabel } from '../utils/persons';
import { t, getLanguage, dayCountLabel } from '../i18n';
import { RecentDocument, DeletedDocument } from '../utils/documentModel';
import { LibraryToolbar, LibraryViewMode } from './LibraryToolbar';
import {
  EMPTY_FILTERS,
  GroupBy,
  LibraryFilters,
  occasionLabel,
  applyFilters,
  groupPoems,
} from '../utils/libraryFilters';

interface LibraryScreenProps {
  savedPoems: RecentDocument[];
  unsavedPoems: RecentDocument[];
  deletedPoems: DeletedDocument[];
  activeDocName: string;
  onOpenPreview: (doc: RecentDocument) => void;
  onOpenInEditor: (doc: RecentDocument) => void;
  onDelete: (doc: RecentDocument, list: 'saved' | 'unsaved') => void;
  onExportDocx: (doc: RecentDocument) => void;
  onExportPdf: (doc: RecentDocument) => void;
  onRename: (doc: RecentDocument, list: 'saved' | 'unsaved') => void;
  onRestore: (doc: DeletedDocument) => void;
  onPermanentDelete: (doc: DeletedDocument) => void;
}

type LibraryTab = 'saved' | 'unsaved' | 'deleted';

const DAYS_UNTIL_PURGE = 30;

// Days remaining before auto-purge, counted from the given ISO timestamp - for Drafts this is
// lastSaved (resets on every re-save), for Deleted it's deletedAt (never resets).
const daysRemaining = (fromIso: string): number => {
  const elapsedMs = Date.now() - new Date(fromIso).getTime();
  const elapsedDays = Math.floor(elapsedMs / (24 * 60 * 60 * 1000));
  return Math.max(0, DAYS_UNTIL_PURGE - elapsedDays);
};

const dayLabel = dayCountLabel;

// Group-by and list/card choice are remembered between visits; filters are not (they reset per tab).
// v2: the defaults changed to cards + Year > Month folders - a new key so every device starts
// from them once, instead of keeping the list view it saved earlier.
const VIEW_STORAGE_KEY = 'hussayni_library_view_v2';
const GROUP_BY_VALUES: GroupBy[] = ['none', 'occasion', 'person', 'year', 'poet'];

const FOLDER_BY_VALUES: FolderBy[] = ['none', 'year-month', 'year-occasion-person'];

// Defaults: card view, in Year > Month folders.
const DEFAULT_VIEW_PREFS: { viewMode: LibraryViewMode; groupBy: GroupBy; folderBy: FolderBy } = {
  viewMode: 'cards',
  groupBy: 'none',
  folderBy: 'year-month',
};

const loadViewPrefs = (): typeof DEFAULT_VIEW_PREFS => {
  try {
    const parsed = JSON.parse(localStorage.getItem(VIEW_STORAGE_KEY) || '{}');
    const folderBy: FolderBy = FOLDER_BY_VALUES.includes(parsed.folderBy) ? parsed.folderBy : DEFAULT_VIEW_PREFS.folderBy;
    return {
      viewMode: parsed.viewMode === 'list' ? 'list' : 'cards',
      // Folders and groups are never both on.
      groupBy: folderBy === 'none' && GROUP_BY_VALUES.includes(parsed.groupBy) ? parsed.groupBy : 'none',
      folderBy,
    };
  } catch {
    return DEFAULT_VIEW_PREFS;
  }
};

// Day + month ("10 Muharram") first, so a long person name can't push it out of a truncated row.
const occasionMeta = (doc: RecentDocument): string[] =>
  [
    formatDayMonth(doc.date, doc.month),
    doc.occasion ? occasionLabel(doc.occasion) : null,
    doc.person ? personLabel(doc.person) : null,
    eventLabel(doc.eventName),
  ].filter((v): v is string => Boolean(v));

const menuItemClass = 'w-full text-left px-3 py-2 hover:bg-slate-100 rounded-md text-xs font-semibold flex items-center gap-2 cursor-pointer';

interface PoemActionsMenuProps {
  doc: RecentDocument;
  tab: LibraryTab;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  actions: Pick<
    LibraryScreenProps,
    'onOpenPreview' | 'onOpenInEditor' | 'onRename' | 'onExportDocx' | 'onExportPdf' | 'onDelete' | 'onRestore' | 'onPermanentDelete'
  >;
}

/** The ⋮ button and its dropdown - shared by list rows and cards. */
const PoemActionsMenu: React.FC<PoemActionsMenuProps> = ({ doc, tab, isOpen, onToggle, onClose, actions }) => {
  const run = (fn: () => void) => () => { onClose(); fn(); };
  const list = tab as 'saved' | 'unsaved';

  return (
    <div className="relative shrink-0">
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 cursor-pointer"
        title={t("More actions")}
      >
        <MoreVertical size={15} />
      </button>

      {isOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-full right-0 mt-1 w-44 bg-white border border-slate-200 rounded-lg shadow-2xl p-1 z-10 select-none"
        >
          {tab === 'deleted' ? (
            <>
              <button onClick={run(() => actions.onRestore(doc as DeletedDocument))} className={`${menuItemClass} text-slate-700`}>
                <RotateCcw size={13} className="text-emerald-500" />
                {t('Restore')}
              </button>
              <button onClick={run(() => actions.onPermanentDelete(doc as DeletedDocument))} className={`${menuItemClass} text-rose-500`}>
                <XCircle size={13} />
                {t('Delete Forever')}
              </button>
            </>
          ) : (
            <>
              <button onClick={run(() => actions.onOpenPreview(doc))} className={`${menuItemClass} text-slate-700`}>
                <Eye size={13} className="text-slate-500" />
                {t('View')}
              </button>
              <button onClick={run(() => actions.onOpenInEditor(doc))} className={`${menuItemClass} text-slate-700`}>
                <ExternalLink size={13} className="text-blue-500" />
                {t('Open in Editor')}
              </button>
              <button onClick={run(() => actions.onRename(doc, list))} className={`${menuItemClass} text-slate-700`}>
                <Pencil size={13} className="text-amber-500" />
                {t('Rename')}
              </button>
              <button onClick={run(() => actions.onExportDocx(doc))} className={`${menuItemClass} text-slate-700`}>
                <Download size={13} className="text-emerald-500" />
                {t('Export (.docx)')}
              </button>
              <button onClick={run(() => actions.onExportPdf(doc))} className={`${menuItemClass} text-slate-700`}>
                <FileDown size={13} className="text-emerald-500" />
                {t('Export (PDF)')}
              </button>
              <button onClick={run(() => actions.onDelete(doc, list))} className={`${menuItemClass} text-rose-500`}>
                <Trash2 size={13} />
                {t('Delete')}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export const LibraryScreen: React.FC<LibraryScreenProps> = ({
  savedPoems,
  unsavedPoems,
  deletedPoems,
  activeDocName,
  onOpenPreview,
  onOpenInEditor,
  onDelete,
  onExportDocx,
  onExportPdf,
  onRename,
  onRestore,
  onPermanentDelete,
}) => {
  const [tab, setTab] = useState<LibraryTab>('saved');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [filters, setFilters] = useState<LibraryFilters>(EMPTY_FILTERS);
  const [{ viewMode, groupBy, folderBy }, setViewPrefs] = useState(loadViewPrefs);
  // Folder paths the user has opened; folders start closed.
  const [openFolders, setOpenFolders] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    localStorage.setItem(VIEW_STORAGE_KEY, JSON.stringify({ viewMode, groupBy, folderBy }));
  }, [viewMode, groupBy, folderBy]);

  // Paths like "1447" exist in both folder views - start each view (and each tab) fully closed.
  useEffect(() => {
    setOpenFolders(new Set());
  }, [folderBy, tab]);

  const toggleFolder = (path: string) =>
    setOpenFolders(prev => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  const actions = { onOpenPreview, onOpenInEditor, onRename, onExportDocx, onExportPdf, onDelete, onRestore, onPermanentDelete };

  const tabList: RecentDocument[] = tab === 'saved' ? savedPoems : tab === 'unsaved' ? unsavedPoems : deletedPoems;
  // Deleted stays a plain list: no filters, grouping or cards there.
  const showToolbar = tab !== 'deleted';
  const effectiveView: LibraryViewMode = showToolbar ? viewMode : 'list';

  const groups = useMemo(() => {
    if (!showToolbar) return groupPoems(tabList, 'none');
    // Sorted by occasion date first, so lists, groups and folders all keep that order.
    return groupPoems(sortByOccasionDate(applyFilters(tabList, filters)), folderBy === 'none' ? groupBy : 'none');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabList, filters, groupBy, folderBy, showToolbar, getLanguage()]);

  // Folders are built from the same filtered poems as the groups.
  const folderTree = useMemo(
    () => (showToolbar && folderBy !== 'none' ? buildFolderTree(groups[0]?.poems ?? [], folderBy) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [groups, folderBy, showToolbar, getLanguage()]
  );

  const visibleCount = groups.reduce((n, g) => n + g.poems.length, 0);

  const emptyMessage = tab === 'saved'
    ? t('No poems saved to the Library yet.')
    : tab === 'unsaved'
    ? t('No drafts.')
    : t('No recently deleted poems.');

  const changeTab = (next: LibraryTab) => {
    setTab(next);
    setOpenMenuId(null);
    setFilters(EMPTY_FILTERS); // options differ per tab
  };

  const menuFor = (doc: RecentDocument) => (
    <PoemActionsMenu
      doc={doc}
      tab={tab}
      isOpen={openMenuId === doc.id}
      onToggle={() => setOpenMenuId(openMenuId === doc.id ? null : doc.id)}
      onClose={() => setOpenMenuId(null)}
      actions={actions}
    />
  );

  const renderRow = (doc: RecentDocument) => (
    <div
      key={doc.id}
      onClick={() => tab !== 'deleted' && onOpenPreview(doc)}
      className={`flex items-center justify-between gap-2 px-4 py-3 transition-colors ${
        tab === 'deleted' ? '' : 'cursor-pointer hover:bg-slate-50'
      } ${doc.name === activeDocName ? 'bg-emerald-50' : ''}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <FileText size={15} className="shrink-0 text-slate-400" />
        <div className="min-w-0">
          <p className="text-sm font-mono font-bold text-slate-800 truncate">{doc.name}</p>
          {tab === 'saved' && (
            <>
              <p className="text-[11px] text-slate-500 truncate">
                {doc.poetName || '—'} · {doc.year || '—'}
              </p>
              {occasionMeta(doc).length > 0 && (
                <p className="text-[11px] text-emerald-600 truncate">{occasionMeta(doc).join(' · ')}</p>
              )}
            </>
          )}
          {tab === 'unsaved' && (
            <p className="text-[11px] text-slate-500">
              {t('Drafts will be auto-deleted in {days}', { days: dayLabel(daysRemaining(doc.lastSaved)) })}
            </p>
          )}
          {tab === 'deleted' && (
            <p className="text-[11px] text-slate-500">
              {t('Permanently deleted in {days}', { days: dayLabel(daysRemaining((doc as DeletedDocument).deletedAt)) })}
            </p>
          )}
        </div>
      </div>
      {menuFor(doc)}
    </div>
  );

  const renderCard = (doc: RecentDocument) => {
    const meta = occasionMeta(doc);
    return (
      <div
        key={doc.id}
        onClick={() => onOpenPreview(doc)}
        // The hover lift (transform) makes each card its own stacking context, so the menu's own
        // z-index only counts inside the card and later cards in the grid paint over it. Lift the
        // card with the open menu above its neighbours.
        className={`group relative flex flex-col gap-2 rounded-xl border p-3.5 cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5 ${
          openMenuId === doc.id ? 'z-20' : ''
        } ${
          doc.name === activeDocName
            ? 'border-emerald-300 bg-emerald-50'
            : 'border-slate-200 bg-white hover:border-slate-300'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:bg-emerald-100 transition-colors">
              <FileText size={15} />
            </div>
            <p className="text-sm font-mono font-bold text-slate-800 truncate" title={doc.name}>{doc.name}</p>
          </div>
          <div className="-mr-1.5 -mt-1">{menuFor(doc)}</div>
        </div>

        {/* pl-[9px]: lines the text up with the file icon's glyph (and the chips' text) below it. */}
        <p className="text-xs text-slate-600 truncate pl-[9px]">
          {doc.year || <span className="text-slate-400">{t('No year')}</span>}
          <span className="text-slate-300"> · </span>
          {doc.poetName ? <bdi>{doc.poetName}</bdi> : <span className="text-slate-400">{t('No poet')}</span>}
        </p>

        {meta.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {meta.map((m, i) => (
              <span
                key={i}
                dir="auto"
                className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100 max-w-full truncate"
              >
                {m}
              </span>
            ))}
          </div>
        )}

        {tab === 'unsaved' && (
          <p className="text-[10px] text-slate-400 mt-auto">
            {t('Auto-deleted in {days}', { days: dayLabel(daysRemaining(doc.lastSaved)) })}
          </p>
        )}
      </div>
    );
  };

  const renderGroupPoems = (poems: RecentDocument[]) =>
    effectiveView === 'cards' ? (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 p-3 sm:p-4">
        {poems.map(renderCard)}
      </div>
    ) : (
      <div className="divide-y divide-slate-100">{poems.map(renderRow)}</div>
    );

  // One collapsible folder: header row, then its subfolders or (deepest level) its poems.
  const renderFolder = (node: FolderNode): React.ReactNode => {
    const isOpen = openFolders.has(node.path);
    const Icon = isOpen ? FolderOpen : FolderIcon;
    return (
      <section key={node.path} className={node.depth === 0 ? 'border-b border-slate-100' : ''}>
        <button
          type="button"
          onClick={() => toggleFolder(node.path)}
          aria-expanded={isOpen}
          style={{ paddingLeft: `${12 + node.depth * 20}px` }}
          className={`w-full flex items-center gap-2 pr-4 py-2 text-left cursor-pointer transition-colors hover:bg-slate-50 ${
            node.depth === 0 ? 'bg-slate-50/60' : ''
          }`}
        >
          <ChevronRight
            size={14}
            className={`shrink-0 text-slate-400 transition-transform duration-150 ${isOpen ? 'rotate-90' : ''}`}
          />
          <Icon
            size={16}
            className={`shrink-0 ${node.depth === 0 ? 'text-amber-500' : node.depth === 1 ? 'text-amber-400' : 'text-amber-300'}`}
          />
          <span
            dir="auto"
            className={`min-w-0 truncate text-slate-700 ${node.depth === 0 ? 'text-sm font-extrabold' : 'text-xs font-bold'}`}
          >
            {node.label}
          </span>
          <span className="shrink-0 px-1.5 rounded-full bg-white border border-slate-200 text-[10px] font-semibold text-slate-500">
            {node.count}
          </span>
        </button>
        {isOpen && (
          node.children.length > 0 ? (
            node.children.map(renderFolder)
          ) : (
            <div style={{ paddingLeft: `${node.depth * 20 + 20}px` }} className="border-t border-slate-100">
              {renderGroupPoems(node.poems)}
            </div>
          )
        )}
      </section>
    );
  };

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950 flex flex-col print:hidden">
      {/* Top bar - height, padding, icon size/gap all matched exactly to the Editor header's
          (App.tsx) so the icon overlays its Editor counterpart pixel-for-pixel during the wipe. */}
      <div className="h-[calc(3.5rem+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)] shrink-0 flex items-center justify-between px-2 sm:px-6 border-b border-slate-800">
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          {/* Spacer - the actual icon is <AppIconButton>, a single persistent fixed-position
              element shared with the Editor header, positioned to overlay exactly here. */}
          <div className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" aria-hidden="true" />
          {/* Revealed left-to-right on enter (matching the Editor header's wipe-out), and wiped
              away right-to-left on exit (the reverse), so the two separate bars read as one
              continuous bar past the (stable) icon. Font size matched exactly to the Editor
              header's "Hussayni Editor" splash title. */}
          <motion.h1
            className="text-white font-extrabold text-sm sm:text-base leading-tight tracking-wide whitespace-nowrap"
            initial={{ clipPath: 'inset(0 100% 0 0)' }}
            animate={{ clipPath: 'inset(0 0% 0 0)' }}
            exit={{ clipPath: 'inset(0 100% 0 0)' }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
          >
            Hussayni Library
          </motion.h1>
        </div>
      </div>

      {/* Tabs + List - this is the only part that animates; the top bar above
          appears/disappears instantly with the screen itself */}
      <motion.div
        className="flex flex-col flex-1 min-h-0"
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
      >
      {/* Tabs */}
      <div className="flex items-center gap-1 px-3 sm:px-6 pt-3 shrink-0">
        {(['saved', 'unsaved', 'deleted'] as LibraryTab[]).map((tabKey) => (
          <button
            key={tabKey}
            onClick={() => changeTab(tabKey)}
            className={`px-3.5 py-2 rounded-t-lg text-xs font-bold cursor-pointer transition-colors ${
              tab === tabKey ? 'bg-white text-emerald-700' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tabKey === 'saved' && t('Saved ({n})', { n: savedPoems.length })}
            {tabKey === 'unsaved' && t('Drafts ({n})', { n: unsavedPoems.length })}
            {tabKey === 'deleted' && t('Deleted ({n})', { n: deletedPoems.length })}
          </button>
        ))}
      </div>

      {/* List - kept white/light regardless of the (dark) tab bar and screen background above */}
      <div className="flex-1 flex flex-col min-h-0 bg-white mx-2 sm:mx-6 mb-4 rounded-b-lg rounded-tr-lg border border-slate-200 overflow-hidden">
        {showToolbar && tabList.length > 0 && (
          <LibraryToolbar
            poems={tabList}
            filters={filters}
            onChangeFilters={setFilters}
            groupBy={groupBy}
            onChangeGroupBy={(g) => setViewPrefs(p => ({ ...p, groupBy: g, folderBy: g === 'none' ? p.folderBy : 'none' }))}
            folderBy={folderBy}
            onChangeFolderBy={(f) => setViewPrefs(p => ({ ...p, folderBy: f, groupBy: f === 'none' ? p.groupBy : 'none' }))}
            viewMode={viewMode}
            onChangeViewMode={(m) => setViewPrefs(p => ({ ...p, viewMode: m }))}
          />
        )}

        <div className="flex-1 overflow-y-auto" onClick={() => setOpenMenuId(null)}>
          {tabList.length === 0 ? (
            <p className="text-sm text-slate-500 text-center p-10">{emptyMessage}</p>
          ) : visibleCount === 0 ? (
            <div className="flex flex-col items-center gap-3 p-10 text-center">
              <p className="text-sm text-slate-500">{t('No poems match these filters.')}</p>
              <button
                type="button"
                onClick={() => setFilters(EMPTY_FILTERS)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex items-center gap-1 cursor-pointer"
              >
                <X size={12} />
                {t('Clear filters')}
              </button>
            </div>
          ) : folderTree ? (
            folderTree.map(renderFolder)
          ) : (
            groups.map(group => (
              <section key={group.key}>
                {group.label && (
                  <h3 className="sticky top-0 z-[5] px-4 py-1.5 bg-slate-100/95 backdrop-blur-sm border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                    <span dir="auto" className="normal-case text-xs text-slate-700">{group.label}</span>
                    <span className="px-1.5 rounded-full bg-white border border-slate-200 text-[10px] text-slate-500">
                      {group.poems.length}
                    </span>
                  </h3>
                )}
                {renderGroupPoems(group.poems)}
              </section>
            ))
          )}
        </div>
      </div>
      </motion.div>
    </div>
  );
};
