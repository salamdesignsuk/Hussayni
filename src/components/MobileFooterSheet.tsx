import React, { useState, useEffect } from 'react';
import { 
  Calendar,
  CalendarDays,
  Feather,
  Trash2,
  X,
  Minus,
  Plus,
  Hash,
  Type,
  Languages,
  SeparatorHorizontal
} from 'lucide-react';
import { SEPARATORS, SEPARATOR_SHORT, SEPARATOR_STYLES } from '../utils/separators';
import { motion, AnimatePresence, useDragControls } from 'motion/react';
import { UserPreferences } from '../utils/documentModel';
import { formatNumeral } from '../utils/numerals';
import { CURRENT_HIJRI_YEAR, CURRENT_HIJRI_MONTH } from '../utils/hijri';
import { HIJRI_MONTHS, MonthLanguage, monthName } from '../utils/hijriDate';
import { t, tc } from '../i18n';

interface MobileFooterSheetProps {
  isOpen: boolean;
  onClose: () => void;
  yearText: string;
  setYearText: (val: string) => void;
  /** The poem's Hijri month (1-12), shared with the Save dialog. */
  month: number | undefined;
  setMonth: (val: number | undefined) => void;
  poetNameText: string;
  setPoetNameText: (val: string) => void;
  preferences?: UserPreferences;
  setPreferences?: React.Dispatch<React.SetStateAction<UserPreferences>>;
}

/** Shared enable/disable + remembered-year logic for the footer controls (mobile sheet & desktop bar). */
export const useFooterToggles = (
  yearText: string,
  setYearText: (val: string) => void,
  poetNameText: string,
  setPoetNameText: (val: string) => void
) => {
  const [leftEnabled, setLeftEnabled] = useState<boolean>(yearText.trim() !== '');
  const [rightEnabled, setRightEnabled] = useState<boolean>(poetNameText.trim() !== '');
  const [selectedYear, setSelectedYear] = useState<string>(yearText || CURRENT_HIJRI_YEAR);

  useEffect(() => {
    if (yearText) {
      setLeftEnabled(true);
      setSelectedYear(yearText);
    } else {
      setLeftEnabled(false);
    }
  }, [yearText]);

  useEffect(() => {
    setRightEnabled(!!poetNameText);
  }, [poetNameText]);

  const handleApplyYear = (year: string) => {
    setSelectedYear(year);
    if (leftEnabled) {
      setYearText(year);
    }
  };

  const toggleLeftFooter = (enabled: boolean) => {
    setLeftEnabled(enabled);
    setYearText(enabled ? (selectedYear || CURRENT_HIJRI_YEAR) : '');
  };

  const toggleRightFooter = (enabled: boolean) => {
    setRightEnabled(enabled);
    if (!enabled) {
      setPoetNameText('');
    }
  };

  return { leftEnabled, rightEnabled, selectedYear, handleApplyYear, toggleLeftFooter, toggleRightFooter };
};

/**
 * Footer month controls (mobile sheet & desktop bar). The month is the poem's own month (the
 * same one the Save dialog sets); preferences decide whether it's printed in the left footer -
 * independently of the year - and whether in Arabic (رجب) or English (Rajab).
 */
export const useFooterMonth = (
  month: number | undefined,
  setMonth: (val: number | undefined) => void,
  preferences: UserPreferences | undefined,
  setPreferences: React.Dispatch<React.SetStateAction<UserPreferences>> | undefined
) => {
  const monthEnabled = !!preferences?.showFooterMonth;
  const language: MonthLanguage = preferences?.footerMonthLanguage === 'en' ? 'en' : 'ar';

  // Steps through the 12 months, wrapping around Dhu al-Hijjah <-> Muharram.
  const changeMonth = (delta: number) => {
    const base = month || CURRENT_HIJRI_MONTH;
    setMonth(((base - 1 + delta + 12) % 12) + 1);
  };

  const toggleMonth = (enabled: boolean) => {
    setPreferences?.(p => ({ ...p, showFooterMonth: enabled }));
    if (enabled && !month) setMonth(CURRENT_HIJRI_MONTH);
  };

  const setLanguage = (lang: MonthLanguage) => setPreferences?.(p => ({ ...p, footerMonthLanguage: lang }));

  return {
    monthEnabled,
    language,
    setLanguage,
    // The name as it will print, and the other language's name as a hint.
    shownName: monthName(month, language),
    otherName: monthName(month, language === 'en' ? 'ar' : 'en'),
    changeMonth,
    toggleMonth,
    resetMonth: () => setMonth(CURRENT_HIJRI_MONTH),
  };
};

/** Switch options for the footer month language - a letter each; the tooltip shows an example. */
export const MONTH_LANGUAGE_OPTIONS: { value: MonthLanguage; label: string; title: string; example: string }[] = [
  { value: 'en', label: 'A', title: 'English month name ({name})', example: HIJRI_MONTHS[6].label },
  { value: 'ar', label: 'أ', title: 'Arabic month name ({name})', example: HIJRI_MONTHS[6].arabic },
];

export const MobileFooterSheet: React.FC<MobileFooterSheetProps> = ({
  isOpen,
  onClose,
  yearText,
  setYearText,
  month,
  setMonth,
  poetNameText,
  setPoetNameText,
  preferences,
  setPreferences
}) => {
  const { leftEnabled, rightEnabled, selectedYear, handleApplyYear, toggleLeftFooter, toggleRightFooter } =
    useFooterToggles(yearText, setYearText, poetNameText, setPoetNameText);
  const { monthEnabled, language, setLanguage, shownName, otherName, changeMonth, toggleMonth, resetMonth } =
    useFooterMonth(month, setMonth, preferences, setPreferences);

  const currentTheme = preferences?.theme || 'slate';
  const sheetTheme = {
    slate: {
      bg: 'bg-slate-950 border-slate-800 text-slate-100',
      titleBorder: 'border-slate-800/60',
      titleText: 'text-slate-400',
      cardBg: 'bg-slate-900/60 border-slate-800/60 text-slate-200',
      label: 'text-slate-200',
      controlBg: 'bg-slate-950 border-slate-800',
      controlBtn: 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-750',
      pillBg: 'bg-slate-800 hover:bg-slate-750 text-slate-300',
      input: 'bg-slate-950 border-slate-800 text-white placeholder:text-slate-600 focus:border-emerald-500',
      borderAccent: 'border-slate-800/40',
    },
    warm: {
      bg: 'bg-[#2d1f18] border border-[#3e2723] text-[#fbe9e7]',
      titleBorder: 'border-[#3e2723]/60',
      titleText: 'text-amber-200/70',
      cardBg: 'bg-[#3e2723]/40 border border-[#4e342e]/60 text-amber-100',
      label: 'text-amber-100',
      controlBg: 'bg-[#1d140f] border border-[#3e2723]',
      controlBtn: 'bg-[#3e2723] hover:bg-[#4e342e] text-[#fbe9e7] border-[#4e342e]',
      pillBg: 'bg-[#4e342e]/70 hover:bg-[#4e342e] text-[#fbe9e7]/90',
      input: 'bg-[#1d140f] border border-[#3e2723] text-[#fbe9e7] placeholder:text-amber-900/60 focus:border-amber-500',
      borderAccent: 'border-[#3e2723]/40',
    },
    dark: {
      bg: 'bg-[#030712] border border-slate-900 text-slate-100',
      titleBorder: 'border-slate-900/60',
      titleText: 'text-slate-400',
      cardBg: 'bg-[#0f172a]/60 border border-slate-800/60 text-slate-200',
      label: 'text-slate-200',
      controlBg: 'bg-[#000000] border border-slate-900',
      controlBtn: 'bg-[#1e293b] hover:bg-slate-800 text-slate-200 border-slate-700/85',
      pillBg: 'bg-slate-800 hover:bg-slate-700 text-slate-300',
      input: 'bg-[#000000] border border-slate-900 text-white placeholder:text-slate-600 focus:border-emerald-400',
      borderAccent: 'border-slate-800/40',
    },
    classic: {
      bg: 'bg-neutral-900 border border-neutral-800 text-white',
      titleBorder: 'border-neutral-800/60',
      titleText: 'text-neutral-400',
      cardBg: 'bg-neutral-950/60 border border-neutral-800/60 text-white',
      label: 'text-white',
      controlBg: 'bg-black border border-neutral-800',
      controlBtn: 'bg-neutral-800 hover:bg-neutral-700 text-white border-neutral-700',
      pillBg: 'bg-neutral-800 hover:bg-neutral-750 text-neutral-300',
      input: 'bg-black border border-neutral-800 text-white placeholder:text-neutral-600 focus:border-white',
      borderAccent: 'border-neutral-800/40',
    }
  }[currentTheme];

  const dragControls = useDragControls();

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 print:hidden select-none"
        >
          {/* Click outside backdrop */}
          <div className="absolute inset-0 select-none" onClick={onClose} />

          {/* Mobile-friendly Pop-Up Modal Card */}
          <motion.div 
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0, bottom: 0.8 }}
            onDragEnd={(event, info) => {
              if (info.offset.y > 120 || info.velocity.y > 350) {
                onClose();
              }
            }}
            className={`relative z-10 w-full max-w-lg ${sheetTheme.bg} rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[85vh] sm:max-h-[80vh] overflow-hidden pb-[calc(1rem+env(safe-area-inset-bottom))] select-none`}
            dir="ltr"
          >
            {/* iPhone Horizontal Pull/Close Line (Top Handle) */}
            <div 
              onPointerDown={(e) => {
                dragControls.start(e);
              }}
              className="flex justify-center pt-4 pb-1 select-none shrink-0 cursor-grab active:cursor-grabbing touch-none"
            >
              <div 
                className="w-12 h-1.5 bg-slate-700/80 hover:bg-slate-500 rounded-full select-none"
                title={t('Slide down to close')}
              />
            </div>

            {/* Title */}
            <div className={`text-center pt-1 pb-3 shrink-0 select-none border-b ${sheetTheme.titleBorder} mb-3.5`}>
              <h3 className={`text-xs font-black uppercase tracking-widest ${sheetTheme.titleText}`}>{t('Footer Settings')}</h3>
            </div>

            {/* Modal Body - 2-Column Side-By-Side Layout for Left & Right Footers */}
            <div className="px-3.5 sm:px-5 pb-4 overflow-y-auto font-sans text-xs select-none">
              <div className="grid grid-cols-2 gap-2.5 items-start">
                
                {/* LEFT COLUMN: Year (left footer) */}
                <div className={`${sheetTheme.cardBg} rounded-2xl p-3 select-none transition-all duration-200 ${leftEnabled ? 'h-auto' : 'h-[56px] flex items-center justify-between'}`}>
                  {leftEnabled ? (
                    <div className="space-y-2.5 w-full">
                      <div className="flex items-center justify-between gap-1 select-none">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Calendar size={14} className="text-emerald-400 shrink-0" />
                          <span className="font-bold text-xs sm:text-sm truncate">{t('Year (left)')}</span>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={leftEnabled}
                            onChange={(e) => toggleLeftFooter(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-7 h-3.5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[1px] after:left-[1px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-500"></div>
                        </label>
                      </div>

                      <div className={`space-y-2 pt-2 border-t ${sheetTheme.borderAccent} select-none`}>
                        {/* Hijri Year Controls (- Year +) */}
                        <div className={`flex items-center justify-between gap-1 ${sheetTheme.controlBg} rounded-xl p-1 select-none`}>
                          <button
                            type="button"
                            onClick={() => {
                              const numericYear = parseInt(selectedYear) || parseInt(CURRENT_HIJRI_YEAR);
                              const newYear = Math.max(1300, numericYear - 1);
                              handleApplyYear(newYear.toString());
                            }}
                            className={`w-8 h-8 rounded-full ${sheetTheme.controlBtn} hover:text-emerald-400 active:scale-95 flex items-center justify-center transition-all cursor-pointer shrink-0`}
                            title={t('Previous year')}
                          >
                            <Minus size={13} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleApplyYear(CURRENT_HIJRI_YEAR)}
                            className={`${preferences?.useArabicNumerals ? 'text-sm sm:text-base' : 'text-[11px] sm:text-xs'} font-extrabold text-emerald-400 hover:text-emerald-300 active:scale-95 text-center flex-1 truncate transition-all cursor-pointer`}
                            title={t('Reset to current year ({year})', { year: CURRENT_HIJRI_YEAR })}
                          >
                            {formatNumeral(selectedYear, preferences?.useArabicNumerals)}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const numericYear = parseInt(selectedYear) || parseInt(CURRENT_HIJRI_YEAR);
                              const newYear = Math.min(1600, numericYear + 1);
                              handleApplyYear(newYear.toString());
                            }}
                            className={`w-8 h-8 rounded-full ${sheetTheme.controlBtn} hover:text-emerald-400 active:scale-95 flex items-center justify-center transition-all cursor-pointer shrink-0`}
                            title={t('Next year')}
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Calendar size={14} className="text-emerald-400 shrink-0" />
                        <span className="font-bold text-xs sm:text-sm truncate">{t('Year (left)')}</span>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={leftEnabled}
                          onChange={(e) => toggleLeftFooter(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-7 h-3.5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[1px] after:left-[1px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </>
                  )}
                </div>

                {/* RIGHT COLUMN: Poet name (right footer) */}
                <div className={`${sheetTheme.cardBg} rounded-2xl p-3 select-none transition-all duration-200 ${rightEnabled ? 'h-auto' : 'h-[56px] flex items-center justify-between'}`}>
                  {rightEnabled ? (
                    <div className="space-y-2.5 w-full">
                      <div className="flex items-center justify-between gap-1 select-none">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Feather size={14} className="text-emerald-400 shrink-0" />
                          <span className="font-bold text-xs sm:text-sm truncate">{t('Poet (right)')}</span>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer shrink-0">
                          <input 
                            type="checkbox"
                            checked={rightEnabled}
                            onChange={(e) => toggleRightFooter(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-7 h-3.5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[1px] after:left-[1px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-500"></div>
                        </label>
                      </div>

                      <div className={`pt-2 border-t ${sheetTheme.borderAccent} space-y-2 select-none`}>
                        <div className="relative">
                          <input 
                            type="text"
                            value={poetNameText}
                            onChange={(e) => setPoetNameText(e.target.value)}
                            placeholder={t('Poet name')}
                            dir={preferences?.editorRtl ? "rtl" : "ltr"}
                            className={`w-full h-10 ${sheetTheme.input} rounded-xl px-2.5 text-xs sm:text-sm outline-none transition-all select-text ${preferences?.editorRtl ? 'text-right' : 'text-left'}`}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Feather size={14} className="text-emerald-400 shrink-0" />
                        <span className="font-bold text-xs sm:text-sm truncate">{t('Poet (right)')}</span>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer shrink-0">
                        <input 
                          type="checkbox"
                          checked={rightEnabled}
                          onChange={(e) => toggleRightFooter(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-7 h-3.5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[1px] after:left-[1px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-500"></div>
                      </label>
                    </>
                  )}
                </div>

                {/* FULL WIDTH: Month (left footer) - on its own switch, independent of the year */}
                <div className={`${sheetTheme.cardBg} rounded-2xl p-3 select-none col-span-2 space-y-2.5`}>
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <CalendarDays size={14} className="text-emerald-400 shrink-0" />
                      <span className="font-bold text-xs sm:text-sm truncate">{t('Month (left)')}</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0" title={t('Show the month in the left footer')}>
                      <input
                        type="checkbox"
                        checked={monthEnabled}
                        onChange={(e) => toggleMonth(e.target.checked)}
                        aria-label={t('Show the month in the left footer')}
                        className="sr-only peer"
                      />
                      <div className="w-7 h-3.5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[1px] after:left-[1px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-500"></div>
                    </label>
                  </div>
                  {monthEnabled && (
                    <div className={`flex items-center gap-2 pt-2 border-t ${sheetTheme.borderAccent}`}>
                      {/* - month + */}
                      <div className={`flex-1 min-w-0 flex items-center justify-between gap-1 ${sheetTheme.controlBg} rounded-xl p-1`}>
                        <button
                          type="button"
                          onClick={() => changeMonth(-1)}
                          className={`w-8 h-8 rounded-full ${sheetTheme.controlBtn} hover:text-emerald-400 active:scale-95 flex items-center justify-center transition-all cursor-pointer shrink-0`}
                          title={t('Previous month')}
                        >
                          <Minus size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={resetMonth}
                          className="flex-1 min-w-0 flex flex-col items-center leading-tight text-emerald-400 hover:text-emerald-300 active:scale-95 transition-all cursor-pointer"
                          title={t('Reset to current month ({month})', { month: monthName(CURRENT_HIJRI_MONTH, language) })}
                        >
                          <span className="text-xs font-extrabold truncate max-w-full" dir="auto">{shownName || '—'}</span>
                          <span className="text-[9px] font-semibold opacity-70 truncate max-w-full" dir="auto">{otherName}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => changeMonth(1)}
                          className={`w-8 h-8 rounded-full ${sheetTheme.controlBtn} hover:text-emerald-400 active:scale-95 flex items-center justify-center transition-all cursor-pointer shrink-0`}
                          title={t('Next month')}
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      {/* Arabic / English name - sliding pill like the numeral switch */}
                      <div className={`flex items-center gap-0.5 ${sheetTheme.controlBg} rounded-xl p-0.5 shrink-0`} role="group" aria-label={t('Month language')}>
                        {MONTH_LANGUAGE_OPTIONS.map(({ value, label, title, example }) => {
                          const selected = language === value;
                          return (
                            <button
                              key={value}
                              type="button"
                              onClick={() => setLanguage(value)}
                              aria-pressed={selected}
                              title={t(title, { name: example })}
                              className="relative w-9 h-8 rounded-lg flex items-center justify-center cursor-pointer overflow-hidden"
                            >
                              {selected && (
                                <motion.div
                                  layoutId="mobileMonthLanguageBg"
                                  className="absolute inset-0 bg-emerald-500 z-0 rounded-lg"
                                  transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                                />
                              )}
                              <span className={`relative z-10 font-black leading-none text-sm ${
                                selected ? 'text-slate-950' : 'text-slate-400'
                              }`}>
                                {label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* COLUMN 1 (ROW 2): Display Page Numbers */}
                <div className={`${sheetTheme.cardBg} rounded-2xl p-3 select-none col-span-1 h-[56px] flex items-center justify-between`}>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Hash size={14} className="text-emerald-400 shrink-0" />
                    <span className="font-bold text-xs sm:text-sm truncate">{t('Page Numbers')}</span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input 
                      type="checkbox"
                      checked={preferences?.showPageNumber !== false}
                      onChange={(e) => {
                        if (setPreferences) {
                          setPreferences(p => ({ ...p, showPageNumber: e.target.checked }));
                        }
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-7 h-3.5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[1px] after:left-[1px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-500"></div>
                  </label>
                </div>

                {/* COLUMN 2 (ROW 2): Footer Font Size */}
                <div className={`${sheetTheme.cardBg} rounded-2xl p-3 select-none col-span-1 h-[56px] flex items-center justify-between`}>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Type size={14} className="text-emerald-400 shrink-0" />
                    <span className="font-bold text-xs sm:text-sm truncate">{tc('size', 'Footer')}</span>
                  </div>
                  {/* Same round stepper buttons as the year/month controls, at a compact size */}
                  <div className={`flex items-center gap-0.5 ${sheetTheme.controlBg} rounded-xl h-7 p-0.5 select-none shrink-0`}>
                    <button
                      type="button"
                      onClick={() => {
                        if (setPreferences) {
                          setPreferences(p => ({ ...p, footerFontSize: Math.max(10, (p.footerFontSize || 14) - 1) }));
                        }
                      }}
                      className={`w-6 h-6 rounded-full flex items-center justify-center ${sheetTheme.controlBtn} hover:text-emerald-400 active:scale-95 transition-all cursor-pointer shrink-0`}
                      title={t('Decrease footer size')}
                    >
                      <Minus size={11} />
                    </button>

                    <span className="text-[10px] sm:text-[11px] font-extrabold text-emerald-400 text-center px-1.5 min-w-[28px] select-none">
                      {preferences?.footerFontSize || 14}px
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        if (setPreferences) {
                          setPreferences(p => ({ ...p, footerFontSize: Math.min(20, (p.footerFontSize || 14) + 1) }));
                        }
                      }}
                      className={`w-6 h-6 rounded-full flex items-center justify-center ${sheetTheme.controlBtn} hover:text-emerald-400 active:scale-95 transition-all cursor-pointer shrink-0`}
                      title={t('Increase footer size')}
                    >
                      <Plus size={11} />
                    </button>
                  </div>
                </div>

                {/* ROW 3 (FULL WIDTH): Numeral Style - same preference as Settings, horizontal switch */}
                <div className={`${sheetTheme.cardBg} rounded-2xl p-3 select-none col-span-2 h-[56px] flex items-center justify-between`}>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Languages size={14} className="text-emerald-400 shrink-0" />
                    <span className="font-bold text-xs sm:text-sm truncate">{t('Numeral Style')}</span>
                  </div>
                  {/* Sliding pill, same style as the desktop H/P switch, laid out horizontally */}
                  <div className={`flex items-center gap-0.5 ${sheetTheme.controlBg} rounded-xl p-0.5 shrink-0`} role="group" aria-label={t('Numeral Style')}>
                    {([
                      { arabic: false, label: '123' },
                      { arabic: true, label: '١٢٣' },
                    ] as const).map(({ arabic, label }) => {
                      const selected = !!preferences?.useArabicNumerals === arabic;
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() => setPreferences?.(p => ({ ...p, useArabicNumerals: arabic }))}
                          aria-pressed={selected}
                          className="relative w-12 h-7 rounded-lg flex items-center justify-center cursor-pointer overflow-hidden"
                        >
                          {selected && (
                            <motion.div
                              layoutId="mobileNumeralStyleBg"
                              className="absolute inset-0 bg-emerald-500 z-0 rounded-lg"
                              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                            />
                          )}
                          <span className={`relative z-10 font-black leading-none ${arabic ? 'text-sm' : 'text-[11px]'} ${
                            selected ? 'text-slate-950' : 'text-slate-400'
                          }`}>
                            {label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* ROW 4 (FULL WIDTH): Line Style - the separator the editor's L button inserts */}
                <div className={`${sheetTheme.cardBg} rounded-2xl p-3 select-none col-span-2 h-[56px] flex items-center justify-between`}>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <SeparatorHorizontal size={14} className="text-emerald-400 shrink-0" />
                    <span className="font-bold text-xs sm:text-sm truncate">{t('Line Style')}</span>
                  </div>
                  <div className={`flex items-center gap-0.5 ${sheetTheme.controlBg} rounded-xl p-0.5 shrink-0`} role="group" aria-label={t('Line Style')}>
                    {SEPARATOR_STYLES.map(style => {
                      const selected = (preferences?.separatorStyle ?? 'underscore') === style;
                      return (
                        <button
                          key={style}
                          type="button"
                          onClick={() => setPreferences?.(p => ({ ...p, separatorStyle: style }))}
                          aria-pressed={selected}
                          title={t('Line style: {style}', { style: SEPARATORS[style] })}
                          className="relative w-12 h-7 rounded-lg flex items-center justify-center cursor-pointer overflow-hidden"
                        >
                          {selected && (
                            <motion.div
                              layoutId="mobileSeparatorStyleBg"
                              className="absolute inset-0 bg-emerald-500 z-0 rounded-lg"
                              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                            />
                          )}
                          <span className={`relative z-10 font-mono font-black text-xs leading-none tracking-tighter ${
                            selected ? 'text-slate-950' : 'text-slate-400'
                          }`}>
                            {SEPARATOR_SHORT[style]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
