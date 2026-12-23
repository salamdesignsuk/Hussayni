import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ThemeClasses } from '../utils/themes';
import { t } from '../i18n';

export interface ConfirmConfig {
  title: string;
  message: string;
  onConfirm: () => void;
}

interface ConfirmDialogProps {
  confirmConfig: ConfirmConfig | null;
  setConfirmConfig: (val: ConfirmConfig | null) => void;
  themeClasses: ThemeClasses;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({ confirmConfig, setConfirmConfig, themeClasses }) => {
  return (
    <>
      {/* CUSTOM CONFIRMATION MODAL OVERLAY */}
      <AnimatePresence>
        {confirmConfig && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[1100] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 print:hidden select-none"
            onClick={() => setConfirmConfig(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className={`w-full max-w-sm rounded-2xl shadow-2xl border p-5 ${themeClasses.cardBg}`}
              onClick={(e) => e.stopPropagation()}
            >
            <h3 className="text-sm font-bold tracking-tight mb-2">{confirmConfig.title}</h3>
            <p className="text-xs text-slate-500 mb-4 leading-relaxed whitespace-pre-line">{confirmConfig.message}</p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                onClick={() => setConfirmConfig(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer text-slate-500"
              >
                {t('Cancel')}
              </button>
              <button
                onClick={() => {
                  confirmConfig.onConfirm();
                  setConfirmConfig(null);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold text-white transition-all cursor-pointer ${themeClasses.accentBg} ${themeClasses.accentHover}`}
              >
                {t('Confirm')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
};
