import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Printer } from 'lucide-react';
import { t } from '../i18n';

interface PrintSettingsDialogProps {
  showPrintToast: boolean;
  setShowPrintToast: (val: boolean) => void;
  /** Runs the actual browser print once the user confirms. */
  onContinue: () => void;
}

export const PrintSettingsDialog: React.FC<PrintSettingsDialogProps> = ({
  showPrintToast,
  setShowPrintToast,
  onContinue
}) => {
  const [neverShowAgain, setNeverShowAgain] = useState<boolean>(false);

  return (
    <>
      {/* PDF PRINT INSTRUCTION TOAST BANNER OVERLAY */}
      <AnimatePresence>
        {showPrintToast && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[1000] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 select-none print:hidden"
            onClick={() => setShowPrintToast(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="bg-white p-6 rounded-xl shadow-2xl max-w-sm text-center border border-slate-100 flex flex-col items-center gap-3.5"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 shadow-sm shrink-0 select-none">
              <Printer size={22} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">{t('Print settings')}</h3>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                {t("Before printing, please verify the following settings in your browser's dialog:")}
              </p>
              <ul className="text-left text-[11px] text-slate-600 mt-3 space-y-1 bg-slate-50 p-3.5 rounded-xl border border-slate-100 list-disc pl-4 font-semibold">
                <li>{t('Printer')} <span className="text-rose-600 font-bold">{t('Destination')}</span>: <span className="bg-rose-50 px-1.5 py-0.5 rounded text-rose-800 text-[10px]">{t('Save as PDF')}</span></li>
                <li>{t('Paper dimensions:')} <span className="font-bold">A4</span></li>
                <li>{t('Margins:')} <span className="font-bold">{t('None')}</span></li>
                <li>{t('Enable')} <span className="font-bold text-slate-800">{t('Background graphics')}</span></li>
              </ul>
            </div>

            {/* Interactive controls */}
            <div className="w-full space-y-3.5 mt-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-500 cursor-pointer justify-center select-none">
                <input 
                  type="checkbox" 
                  checked={neverShowAgain} 
                  onChange={(e) => setNeverShowAgain(e.target.checked)}
                  className="rounded text-rose-600 focus:ring-rose-500 border-slate-300 w-4 h-4 cursor-pointer"
                />
                <span>{t('Never show this again')}</span>
              </label>

              <div className="flex gap-2.5 w-full">
                <button
                  onClick={() => setShowPrintToast(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold py-2 rounded-lg transition-colors cursor-pointer"
                >
                  {t('Cancel')}
                </button>
                <button
                  onClick={() => {
                    if (neverShowAgain) {
                      localStorage.setItem('hussayni_never_show_print_toast', 'true');
                    }
                    setShowPrintToast(false);
                    onContinue();
                  }}
                  className="flex-1 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold py-2 rounded-lg transition-colors cursor-pointer shadow-sm"
                >
                  {t('Continue')}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
};
