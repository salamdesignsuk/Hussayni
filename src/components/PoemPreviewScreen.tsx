import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X, ExternalLink, Download, ChevronDown, Minus, Plus, Feather, Calendar, CalendarHeart, type LucideIcon } from 'lucide-react';
import { ParsedPage, RecentDocument, UserPreferences } from '../utils/documentModel';
import { occasionLabel } from '../utils/libraryFilters';
import { motion } from 'motion/react';
import { A4Page, useScaledHeight } from '../utils/renderer';
import { footerLeftText, formatDayMonth } from '../utils/hijriDate';
import { eventLabel, personLabel } from '../utils/persons';
import { t } from '../i18n';

interface PoemPreviewScreenProps {
  doc: RecentDocument;
  pages: ParsedPage[];
  preferences: UserPreferences;
  onClose: () => void;
  onOpenInEditor: () => void;
  onExportDocx: () => void;
  onExportPdf: () => void;
}

const MIN_ZOOM = 20;
const MAX_ZOOM = 150;

export const PoemPreviewScreen: React.FC<PoemPreviewScreenProps> = ({
  doc,
  pages,
  preferences,
  onClose,
  onOpenInEditor,
  onExportDocx,
  onExportPdf,
}) => {
  const occasionText = [doc.occasion ? occasionLabel(doc.occasion) : null, doc.person ? personLabel(doc.person) : null]
    .filter(Boolean)
    .join(' · ');
  // Day + month ("10 Muharram") and event name - shown in the occasion's tooltip only.
  const occasionDetails = [formatDayMonth(doc.date, doc.month), eventLabel(doc.eventName)].filter(Boolean).join(' · ');
  const metaItems: { key: string; icon: LucideIcon; label: string; text: string; tooltip?: string }[] = [
    { key: 'poet', icon: Feather, label: t('Poet'), text: doc.poetName?.trim() || '' },
    { key: 'year', icon: Calendar, label: t('Year'), text: doc.year?.trim() || '' },
    {
      key: 'occasion',
      icon: CalendarHeart,
      label: t('Occasion'),
      text: occasionText,
      tooltip: occasionDetails ? t('Occasion: {text} ({details})', { text: occasionText, details: occasionDetails }) : undefined,
    },
  ].filter(item => item.text);

  const renderMeta = (className: string) =>
    metaItems.length > 0 && (
      <div className={`items-center gap-x-3 text-[11px] text-slate-400 leading-tight min-w-0 ${className}`}>
        {metaItems.map(({ key, icon: Icon, label, text, tooltip }) => (
          <span key={key} className="flex items-center gap-1 min-w-0 shrink" title={tooltip ?? label}>
            <Icon size={11} className="text-emerald-400 shrink-0" aria-label={label} />
            <bdi className="truncate">{text}</bdi>
          </span>
        ))}
      </div>
    );

  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(100);
  const scaled = useScaledHeight<HTMLDivElement>(zoom);

  // Close the Export dropdown on any click/tap outside it, or on Escape.
  useEffect(() => {
    if (!showExportMenu) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (!exportMenuRef.current?.contains(e.target as Node)) setShowExportMenu(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowExportMenu(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showExportMenu]);
  const containerRef = useRef<HTMLDivElement>(null);
  const fittedForDocId = useRef<string | null>(null);

  // Printing this screen must hide the rest of the app (see the matching
  // `body.hussayni-library-print main` rule in index.css) since it renders
  // outside <main> and isn't covered by the app's existing print stylesheet.
  useEffect(() => {
    document.body.classList.add('hussayni-library-print');
    return () => {
      document.body.classList.remove('hussayni-library-print');
    };
  }, []);

  // Fits the page width to the available screen width. Returns false if the page isn't laid out yet.
  const fitToWidth = (): boolean => {
    const containerEl = containerRef.current;
    const pageEl = containerEl?.querySelector('.page') as HTMLElement | null;
    if (!containerEl || !pageEl) return false;
    const containerWidth = containerEl.clientWidth - 48;
    // offsetWidth ignores the zoom's CSS transform, so this is the page's natural width.
    const naturalPageWidth = pageEl.offsetWidth;
    if (containerWidth > 0 && naturalPageWidth > 0) {
      setZoom(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.floor((containerWidth / naturalPageWidth) * 100))));
    }
    return true;
  };

  // Fit once per poem opened; the zoom value in the pill re-fits on demand.
  useLayoutEffect(() => {
    if (pages.length === 0 || fittedForDocId.current === doc.id) return;
    if (fitToWidth()) fittedForDocId.current = doc.id;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id, pages]);

  return (
    // Fades/slides in on open and back out on close (App wraps this in AnimatePresence).
    // print:opacity-100!/transform-none! override the inline animation styles, so a PDF export
    // started while the screen is still fading in never prints a faded or shifted page.
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24 }}
      transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
      className="fixed inset-0 z-[80] bg-slate-200 flex flex-col print:static print:inset-auto print:h-auto print:overflow-visible print:bg-white print:opacity-100! print:transform-none!"
    >
      {/* Top bar */}
      <div className="h-14 shrink-0 flex items-center justify-between px-3 sm:px-6 bg-slate-900 shadow-md print:hidden">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-white/10 rounded-lg text-slate-300 cursor-pointer shrink-0"
            title={t('Back to Library')}
          >
            <X size={18} />
          </button>
          <div className="min-w-0">
            <h1 className="text-white font-mono font-bold text-sm truncate leading-tight">{doc.name}</h1>
            {/* Desktop/tablet: inline under the name */}
            {renderMeta('hidden sm:flex mt-0.5 overflow-hidden')}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onOpenInEditor}
            className="px-3 py-1.5 hover:bg-white/10 rounded-lg text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <ExternalLink size={14} className="text-blue-400" />
            <span className="hidden sm:inline">{t('Open in Editor')}</span>
          </button>

          <div className="relative" ref={exportMenuRef}>
            <button
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              <span>{t('Export')}</span>
              <ChevronDown size={12} className={`transition-transform ${showExportMenu ? 'rotate-180' : ''}`} />
            </button>
            {showExportMenu && (
              <div className="absolute top-full right-0 mt-1.5 w-40 bg-slate-800 border border-slate-700 rounded-lg shadow-2xl p-1 z-10 select-none">
                <button
                  onClick={() => { setShowExportMenu(false); onExportDocx(); }}
                  className="w-full text-left px-3 py-2 hover:bg-white/10 rounded-md text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Word (.docx)
                </button>
                <button
                  onClick={() => { setShowExportMenu(false); onExportPdf(); }}
                  className="w-full text-left px-3 py-2 hover:bg-white/10 rounded-md text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  {t('PDF (Print)')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Phones: too narrow beside the buttons, so give the details their own row */}
      {renderMeta('flex sm:hidden flex-wrap gap-y-1 px-4 py-1.5 bg-slate-900 border-t border-slate-800 print:hidden')}

      {/* Read-only page preview, reusing the same A4Page/print CSS as the live editor */}
      {/* pb-20: just enough room below the last page to scroll it clear of the floating zoom pill. */}
      <div ref={containerRef} className="flex-1 overflow-auto pt-6 pb-20 print:p-0 print:overflow-visible">
        <div
          ref={scaled.ref}
          className="flex flex-col items-center gap-6 print:gap-0 print:mb-0!"
          style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center', marginBottom: scaled.marginBottom }}
        >
          {pages.map((page) => (
            <A4Page
              key={page.pageNumber}
              page={page}
              totalPages={pages.length}
              yearText={footerLeftText(doc.year || '', doc.month, preferences.showFooterMonth, preferences.footerMonthLanguage)}
              poetNameText={doc.poetName}
              showPageNumber={preferences.showPageNumber !== false}
              footerFontSize={preferences.footerFontSize || 14}
              useArabicNumerals={preferences.useArabicNumerals}
              paragraphSpacing={preferences.paragraphSpacing}
            />
          ))}
        </div>
      </div>

      {/* Zoom pill, matching the main editor's preview zoom control */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-10 bg-slate-900/95 text-white p-1 rounded-full flex items-center gap-1.5 shadow-2xl select-none print:hidden">
        <button
          onClick={() => setZoom(z => Math.max(MIN_ZOOM, z - 10))}
          className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 active:scale-90 active:bg-emerald-500 active:text-slate-950 flex items-center justify-center transition-all cursor-pointer"
          title={t('Zoom out')}
        >
          <Minus size={15} />
        </button>
        <button
          type="button"
          onClick={fitToWidth}
          className="px-1 min-w-[52px] h-8 flex items-center justify-center text-center rounded-full cursor-pointer hover:bg-slate-800 active:scale-95 transition-all"
          title={t('Fit to screen')}
        >
          <span className="text-[13px] font-black text-emerald-400 tracking-tight leading-none">{zoom}%</span>
        </button>
        <button
          onClick={() => setZoom(z => Math.min(MAX_ZOOM, z + 10))}
          className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 active:scale-90 active:bg-emerald-500 active:text-slate-950 flex items-center justify-center transition-all cursor-pointer"
          title={t('Zoom in')}
        >
          <Plus size={15} />
        </button>
      </div>
    </motion.div>
  );
};
