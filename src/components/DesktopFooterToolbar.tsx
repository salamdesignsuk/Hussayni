import React, { useState, useEffect } from 'react';
import { Calendar, Feather, Hash, Type, Minus, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserPreferences } from '../utils/documentModel';
import { formatNumeral } from '../utils/numerals';
import { CURRENT_HIJRI_YEAR } from '../utils/hijri';
import { useFooterToggles, useFooterMonth, MONTH_LANGUAGE_OPTIONS } from './MobileFooterSheet';
import { SEPARATORS, SEPARATOR_SHORT, SEPARATOR_STYLES } from '../utils/separators';
import { t, tc } from '../i18n';

interface DesktopFooterToolbarProps {
  yearText: string;
  setYearText: (val: string) => void;
  /** The poem's Hijri month (1-12), shared with the Save dialog. */
  month: number | undefined;
  setMonth: (val: number | undefined) => void;
  poetNameText: string;
  setPoetNameText: (val: string) => void;
  preferences: UserPreferences;
  setPreferences: React.Dispatch<React.SetStateAction<UserPreferences>>;
  /** Viewport x (px) of the bar's left edge - keeps it inside the preview pane, right of the resizer. */
  leftOffset: number;
}

type ActivePopup = 'none' | 'year' | 'poet' | 'footerSize';

const Switch: React.FC<{ checked: boolean; onChange: (checked: boolean) => void; title: string }> = ({ checked, onChange, title }) => (
  <label className="relative inline-flex items-center cursor-pointer shrink-0" title={title}>
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only peer" />
    <div className="w-7 h-3.5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[1px] after:left-[1px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-500"></div>
  </label>
);

const roundBtn =
  'w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 active:scale-90 active:bg-emerald-500 active:text-slate-950 text-white flex items-center justify-center transition-all cursor-pointer border border-slate-700/80';

export const DesktopFooterToolbar: React.FC<DesktopFooterToolbarProps> = ({
  yearText,
  setYearText,
  month,
  setMonth,
  poetNameText,
  setPoetNameText,
  preferences,
  setPreferences,
  leftOffset
}) => {
  const [activePopup, setActivePopup] = useState<ActivePopup>('none');
  const { leftEnabled, rightEnabled, selectedYear, handleApplyYear, toggleLeftFooter, toggleRightFooter } =
    useFooterToggles(yearText, setYearText, poetNameText, setPoetNameText);
  const { monthEnabled, language, setLanguage, shownName, otherName, changeMonth, toggleMonth, resetMonth } =
    useFooterMonth(month, setMonth, preferences, setPreferences);

  useEffect(() => {
    if (activePopup === 'none') return;
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.footer-toolbar-item') && !target.closest('.footer-adjuster')) {
        setActivePopup('none');
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [activePopup]);

  const togglePopup = (popup: ActivePopup) => {
    setActivePopup(prev => (prev === popup ? 'none' : popup));
  };

  const useArabic = preferences.useArabicNumerals;
  const footerFontSize = preferences.footerFontSize || 14;
  const showPageNumber = preferences.showPageNumber !== false;

  const changeYear = (delta: number) => {
    const numericYear = parseInt(selectedYear) || parseInt(CURRENT_HIJRI_YEAR);
    handleApplyYear(Math.min(1600, Math.max(1300, numericYear + delta)).toString());
  };

  const changeFooterSize = (delta: number) => {
    setPreferences(p => ({ ...p, footerFontSize: Math.min(20, Math.max(10, (p.footerFontSize || 14) + delta)) }));
  };

  const renderPopover = (popupKey: ActivePopup, className: string, children: React.ReactNode) => (
    <AnimatePresence>
      {activePopup === popupKey && (
        <motion.div
          key={popupKey}
          initial={{ opacity: 0, x: -12, scale: 0.95 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -12, scale: 0.95 }}
          transition={{ type: 'spring', damping: 25, stiffness: 350 }}
          className={`footer-adjuster absolute left-[calc(100%+24px)] top-1/2 -translate-y-1/2 flex flex-col items-center bg-slate-900 border border-slate-700/80 rounded-2xl p-1.5 select-none shadow-2xl z-50 shrink-0 gap-1.5 ${className}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );

  const renderToolbarButton = (
    popupKey: ActivePopup,
    title: string,
    icon: React.ReactElement<{ className?: string }>,
    label: string,
    dimmed = false
  ) => {
    const isActive = activePopup === popupKey;
    return (
      <button
        type="button"
        onClick={() => togglePopup(popupKey)}
        className={`relative w-11 h-11 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer shadow-md border overflow-hidden ${
          isActive ? 'border-emerald-400 scale-105' : 'bg-slate-800/90 hover:bg-slate-700 border-slate-700/80'
        }`}
        title={title}
      >
        <AnimatePresence>
          {isActive && (
            <motion.div
              layoutId="desktopActiveFooterPopupBg"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-emerald-500 z-0"
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            />
          )}
        </AnimatePresence>
        {React.cloneElement(icon, {
          className: `relative z-10 transition-colors duration-150 ${isActive ? 'text-slate-950' : dimmed ? 'text-slate-500' : 'text-emerald-400'}`
        })}
        <span
          className={`relative z-10 text-[9px] font-black transition-colors duration-150 leading-none mt-0.5 truncate max-w-[38px] ${
            isActive ? 'text-slate-950' : dimmed ? 'text-slate-500' : 'text-slate-200'
          }`}
        >
          {label}
        </span>
      </button>
    );
  };

  return (
    <div
      style={{ left: leftOffset }}
      className="hidden lg:flex fixed top-1/2 -translate-y-1/2 flex-col items-center gap-3 bg-slate-900/95 text-white p-3 rounded-2xl border border-slate-700/90 shadow-2xl backdrop-blur-md z-40 select-none print:hidden"
    >
      {/* TITLE */}
      <div className="flex flex-col items-center gap-2 -mb-0.5" title={t('Footer Settings')}>
        <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 leading-none">{t('Footer')}</span>
        <div className="w-7 h-px bg-slate-800"></div>
      </div>

      {/* 1. YEAR (LEFT FOOTER) */}
      <div className="relative footer-toolbar-item">
        {renderToolbarButton(
          'year',
          t('Year & month (left footer)'),
          <Calendar size={14} />,
          leftEnabled ? formatNumeral(selectedYear, useArabic) : monthEnabled && shownName ? shownName : t('Off'),
          !leftEnabled && !monthEnabled
        )}
        {renderPopover(
          'year',
          '!flex-row !items-start !gap-1',
          <>
            {/* Year column */}
            <div className="w-11 flex flex-col items-center gap-1.5">
              <span className="text-[8px] font-black uppercase tracking-wider text-slate-400 leading-none pt-1">{t('Year')}</span>
              <div className="py-1">
                <Switch checked={leftEnabled} onChange={toggleLeftFooter} title={t('Show year in left footer')} />
              </div>
              <button type="button" onClick={() => changeYear(1)} className={roundBtn} title={t('Next year')}>
                <Plus size={13} />
              </button>
              <button
                type="button"
                onClick={() => handleApplyYear(CURRENT_HIJRI_YEAR)}
                className="w-full h-7 flex items-center justify-center text-[10px] font-black text-emerald-400 hover:text-emerald-300 tracking-tight leading-none whitespace-nowrap cursor-pointer"
                title={t('Reset to current year ({year})', { year: CURRENT_HIJRI_YEAR })}
              >
                {formatNumeral(selectedYear, useArabic)}
              </button>
              <button type="button" onClick={() => changeYear(-1)} className={roundBtn} title={t('Previous year')}>
                <Minus size={13} />
              </button>
            </div>

            <div className="w-px self-stretch bg-slate-800 my-1" />

            {/* Month column - its own switch, independent of the year */}
            <div className={`w-[72px] flex flex-col items-center gap-1.5 transition-opacity ${monthEnabled ? '' : 'opacity-50'}`}>
              <span className="text-[8px] font-black uppercase tracking-wider text-slate-400 leading-none pt-1">{t('Month')}</span>
              <div className="py-1">
                <Switch checked={monthEnabled} onChange={toggleMonth} title={t('Show the month in the left footer')} />
              </div>
              <button type="button" onClick={() => changeMonth(1)} className={roundBtn} title={t('Next month')}>
                <Plus size={13} />
              </button>
              <button
                type="button"
                onClick={resetMonth}
                className="w-full h-7 flex flex-col items-center justify-center text-emerald-400 hover:text-emerald-300 leading-none cursor-pointer"
                title={t('Click to reset to the current month')}
              >
                <span className="text-[10px] font-black whitespace-nowrap" dir="auto">{shownName || '—'}</span>
                <span className="text-[8px] font-semibold text-slate-400 whitespace-nowrap mt-0.5" dir="auto">{otherName}</span>
              </button>
              <button type="button" onClick={() => changeMonth(-1)} className={roundBtn} title={t('Previous month')}>
                <Minus size={13} />
              </button>
              {/* Arabic / English name - sliding pill like the numeral switch */}
              <div
                className="mt-0.5 bg-slate-950/60 p-0.5 rounded-lg border border-slate-700/80 flex items-center gap-0.5"
                role="group"
                aria-label={t('Month language')}
              >
                {MONTH_LANGUAGE_OPTIONS.map(({ value, label, title, example }) => {
                  const selected = language === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setLanguage(value)}
                      aria-pressed={selected}
                      title={t(title, { name: example })}
                      className="relative w-8 h-6 rounded-md flex items-center justify-center cursor-pointer overflow-hidden"
                    >
                      {selected && (
                        <motion.div
                          layoutId="desktopMonthLanguageBg"
                          className="absolute inset-0 bg-emerald-500 z-0 rounded-md"
                          transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                        />
                      )}
                      <span className={`relative z-10 font-black leading-none text-[11px] ${
                        selected ? 'text-slate-950' : 'text-slate-300'
                      }`}>
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* 2. POET NAME (RIGHT FOOTER) */}
      <div className="relative footer-toolbar-item">
        {renderToolbarButton('poet', t('Poet name (right footer)'), <Feather size={14} />, rightEnabled ? tc('poet', 'On') : tc('poet', 'Off'), !rightEnabled)}
        {renderPopover(
          'poet',
          'w-56 !items-stretch p-2.5 gap-2',
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-200">{t('Poet (right)')}</span>
              <Switch checked={rightEnabled} onChange={toggleRightFooter} title={t('Show poet name in right footer')} />
            </div>
            {rightEnabled && (
              <input
                type="text"
                autoFocus
                value={poetNameText}
                onChange={(e) => setPoetNameText(e.target.value)}
                placeholder={t('Poet name')}
                dir={preferences.editorRtl ? 'rtl' : 'ltr'}
                className={`w-full bg-slate-950 border border-slate-800 text-white placeholder:text-slate-600 focus:border-emerald-500 rounded-xl px-2.5 py-1.5 text-xs outline-none transition-all select-text ${
                  preferences.editorRtl ? 'text-right' : 'text-left'
                }`}
              />
            )}
          </>
        )}
      </div>

      <div className="w-7 h-px bg-slate-800 my-0.5"></div>

      {/* 3. PAGE NUMBERS (DIRECT TOGGLE) */}
      <button
        type="button"
        onClick={() => setPreferences(p => ({ ...p, showPageNumber: !(p.showPageNumber !== false) }))}
        className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer shadow-md border active:scale-95 ${
          showPageNumber
            ? 'bg-emerald-500 border-emerald-400 text-slate-950'
            : 'bg-slate-800/90 hover:bg-slate-700 border-slate-700/80 text-slate-500'
        }`}
        title={showPageNumber ? t('Hide page numbers') : t('Show page numbers')}
      >
        <Hash size={14} />
        <span className="text-[9px] font-black leading-none">{showPageNumber ? tc('pages', 'On') : tc('pages', 'Off')}</span>
      </button>

      {/* 4. FOOTER FONT SIZE */}
      <div className="relative footer-toolbar-item">
        {renderToolbarButton('footerSize', t('Footer font size'), <Type size={14} />, `${footerFontSize}`)}
        {renderPopover(
          'footerSize',
          'w-11',
          <>
            <button type="button" onClick={() => changeFooterSize(1)} className={roundBtn} title={t('Increase footer size')}>
              <Plus size={13} />
            </button>
            <div className="w-full py-1 text-center select-none">
              <span className="text-[10px] font-black text-emerald-400 tracking-tight leading-none block whitespace-nowrap">
                {footerFontSize}px
              </span>
            </div>
            <button type="button" onClick={() => changeFooterSize(-1)} className={roundBtn} title={t('Decrease footer size')}>
              <Minus size={13} />
            </button>
          </>
        )}
      </div>

      <div className="w-7 h-px bg-slate-800 my-0.5"></div>

      {/* 5. NUMERAL STYLE - same preference as Settings > Numeral Style. A sliding pill like the
          preview bar's H/P switch, laid out horizontally (44px wide, the bar's button width). */}
      <div
        className="bg-slate-950/60 p-0.5 rounded-xl border border-slate-700/80 flex flex-row items-center gap-0.5 shadow-md select-none"
        role="group"
        aria-label={t('Numeral style (dates & page numbers)')}
        title={t('Numeral style (dates & page numbers)')}
      >
        {([
          { arabic: false, label: '123', title: 'Western digits (123)' },
          { arabic: true, label: '١٢٣', title: 'Arabic-Indic digits (١٢٣)' },
        ] as const).map(({ arabic, label, title }) => {
          const selected = !!useArabic === arabic;
          return (
            <button
              key={label}
              type="button"
              onClick={() => setPreferences(p => ({ ...p, useArabicNumerals: arabic }))}
              aria-pressed={selected}
              title={t(title)}
              className="relative w-[18px] h-9 rounded-lg flex items-center justify-center cursor-pointer overflow-hidden"
            >
              {selected && (
                <motion.div
                  layoutId="desktopNumeralStyleBg"
                  className="absolute inset-0 bg-emerald-500 z-0 rounded-lg"
                  transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                />
              )}
              <span className={`relative z-10 font-black leading-none ${arabic ? 'text-[10px]' : 'text-[8px]'} ${
                selected ? 'text-slate-950' : 'text-slate-300'
              }`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>

      {/* 6. LINE STYLE - the separator the editor's L button inserts. A vertical sliding pill
          like the preview bar's H/P switch. */}
      <div
        className="bg-slate-950/60 p-0.5 rounded-xl border border-slate-700/80 flex flex-col items-center gap-0.5 shadow-md select-none"
        role="group"
        aria-label={t('Line style (L button)')}
        title={t('Line style (L button)')}
      >
        {SEPARATOR_STYLES.map(style => {
          const selected = (preferences.separatorStyle ?? 'underscore') === style;
          return (
            <button
              key={style}
              type="button"
              onClick={() => setPreferences(p => ({ ...p, separatorStyle: style }))}
              aria-pressed={selected}
              title={t('Line style: {style}', { style: SEPARATORS[style] })}
              className="relative w-[38px] h-7 rounded-lg flex items-center justify-center cursor-pointer overflow-hidden"
            >
              {selected && (
                <motion.div
                  layoutId="desktopSeparatorStyleBg"
                  className="absolute inset-0 bg-emerald-500 z-0 rounded-lg"
                  transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                />
              )}
              <span className={`relative z-10 font-mono font-black text-[11px] leading-none tracking-tighter ${
                selected ? 'text-slate-950' : 'text-slate-300'
              }`}>
                {SEPARATOR_SHORT[style]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
