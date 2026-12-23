import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Save, Printer, Loader2, Download, FileText, Calendar, Image } from 'lucide-react';
import { UserPreferences } from '../utils/documentModel';
import { exportAllHeaderImages } from '../utils/imageExporter';
import { t } from '../i18n';

interface ExportModalProps {
  showExportModal: boolean;
  setShowExportModal: (val: boolean) => void;
  preferences: UserPreferences;
  setPreferences: React.Dispatch<React.SetStateAction<UserPreferences>>;
  handleLaunchPrint: () => void;
  handleLaunchDocx: () => void;
  isGeneratingDocx: boolean;
  docName: string;
  extractedHeaders: string[];
  handleSaveSource: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  showExportModal,
  setShowExportModal,
  preferences,
  setPreferences,
  handleLaunchPrint,
  handleLaunchDocx,
  isGeneratingDocx,
  docName,
  extractedHeaders,
  handleSaveSource
}) => {
  return (
    <>
      {/* EXPORT OPTIONS CONSOLE MODAL */}
      <AnimatePresence>
        {showExportModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 select-none print:hidden"
            onClick={() => setShowExportModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
            {/* Header */}
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-500 flex items-center justify-center text-slate-950 shadow-md">
                  <Download size={18} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold tracking-tight">{t('Export')}</h3>
                </div>
              </div>
              <button 
                onClick={() => setShowExportModal(false)}
                aria-label={t('Close')}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer text-lg font-medium p-1"
              >
                ✕
              </button>
            </div>

            {/* Options list */}
            <div className="p-6 space-y-4">
              
              {/* Quick Settings within Export Modal */}
              <div className="bg-slate-50 border border-slate-200/60 p-3.5 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="text-slate-500 shrink-0">
                    <Calendar size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">{t('File name date & time stamp')}</h4>
                    <p className="text-[10px] text-slate-500">{t('e.g., filename_2026-07-21_05-05.docx')}</p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer select-none">
                  <input 
                    type="checkbox"
                    checked={preferences.includeExportTimestamp !== false}
                    onChange={(e) => setPreferences(p => ({ ...p, includeExportTimestamp: e.target.checked }))}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                </label>
              </div>

              {/* Option A: PDF Vector layout (Hidden in Header Mode) */}
              {preferences.outputMode !== 'H' && (
                <div className="border-2 border-rose-300 hover:border-rose-500 bg-rose-50/20 p-4 rounded-xl transition-all duration-150 flex items-start gap-3.5 shadow-2xs">
                  <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 shrink-0 select-none">
                    <Printer size={18} />
                  </div>
                  <div className="flex-grow min-w-0">
                    <h4 className="font-extrabold text-sm text-slate-900">{t('PDF Document')}</h4>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {t('Please set correct print settings')}
                    </p>
                    <button
                      onClick={handleLaunchPrint}
                      className="mt-3 bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Printer size={12} />
                      <span>{t('PDF Print')}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Option B: Microsoft Word Document (.docx) (Hidden in Header Mode) */}
              {preferences.outputMode !== 'H' && (
                <div className="border-2 border-blue-300 hover:border-blue-500 bg-blue-50/20 p-4 rounded-xl transition-all duration-150 flex items-start gap-3.5 shadow-2xs">
                  <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 shrink-0 select-none">
                    <FileText size={18} />
                  </div>
                  <div className="flex-grow min-w-0">
                    <h4 className="font-extrabold text-sm text-slate-900">{t('Microsoft Word Document')}</h4>
                    <button
                      onClick={handleLaunchDocx}
                      disabled={isGeneratingDocx}
                      className="mt-3 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-300 text-white text-[11px] font-bold px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-sm cursor-pointer max-w-full overflow-hidden"
                    >
                      {isGeneratingDocx ? (
                        <Loader2 size={12} className="animate-spin shrink-0" />
                      ) : (
                        <Download size={12} className="shrink-0" />
                      )}
                      <span className="truncate font-mono font-bold block min-w-0 max-w-[150px] min-[400px]:max-w-[200px] sm:max-w-[340px]">
                        {isGeneratingDocx ? t('Compiling XML...') : (docName ? (docName.toLowerCase().endsWith('.docx') ? docName : `${docName}.docx`) : 'document.docx')}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Option C: Header Only Slide Images (PNG / JPG) - only relevant in Header Mode */}
              {preferences.outputMode === 'H' && (
              <div className="border-2 border-emerald-300 hover:border-emerald-500 bg-emerald-50/20 p-4 rounded-xl transition-all duration-150 flex items-start gap-3.5 shadow-2xs">
                <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shrink-0 select-none">
                  <Image size={18} />
                </div>
                <div className="flex-grow min-w-0">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-extrabold text-sm text-slate-900">{t('Header Only')}</h4>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                      1920 × 1080
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => {
                        exportAllHeaderImages({
                          headers: extractedHeaders,
                          fontSize: preferences.headerFontSize || 145,
                          lineSpacing: preferences.headerLineSpacing || 1.2,
                          theme: preferences.headerTheme || 'dark',
                          format: 'png',
                          docName
                        });
                        setShowExportModal(false);
                      }}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold py-2 px-3 rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Download size={13} />
                      <span>PNG{extractedHeaders.length > 1 ? '(s)' : ''}</span>
                    </button>

                    <button
                      onClick={() => {
                        exportAllHeaderImages({
                          headers: extractedHeaders,
                          fontSize: preferences.headerFontSize || 145,
                          lineSpacing: preferences.headerLineSpacing || 1.2,
                          theme: preferences.headerTheme || 'dark',
                          format: 'jpg',
                          docName
                        });
                        setShowExportModal(false);
                      }}
                      className="bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold py-2 px-3 rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Download size={13} />
                      <span>JPG{extractedHeaders.length > 1 ? '(s)' : ''}</span>
                    </button>
                  </div>
                </div>
              </div>
              )}

              {/* Option D: Raw Source Markup (.txt) */}
              <div className="border-2 border-amber-300 hover:border-amber-500 bg-amber-50/20 p-4 rounded-xl transition-all duration-150 flex items-start gap-3.5 shadow-2xs">
                <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 shrink-0 select-none">
                  <Save size={18} />
                </div>
                <div className="flex-grow min-w-0">
                  <h4 className="font-extrabold text-sm text-slate-900">{t('Source Markup')}</h4>
                  <button
                    onClick={() => {
                      handleSaveSource();
                      setShowExportModal(false);
                    }}
                    className="mt-3 bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Download size={12} />
                    <span>.txt</span>
                  </button>
                </div>
              </div>

            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
};
