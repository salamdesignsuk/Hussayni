import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ExternalLink } from 'lucide-react';
import type { UsePwaResult as PwaState } from '../utils/usePwa';
import { APP_VERSION, BUILD_DATE, COMMIT_HASH, BUILD_ENV } from '../constants';
import { t } from '../i18n';

interface AboutDialogProps {
  showAbout: boolean;
  setShowAbout: (val: boolean) => void;
  pwa: PwaState;
}

export const AboutDialog: React.FC<AboutDialogProps> = ({ showAbout, setShowAbout, pwa }) => {
  return (
    <>
      {/* SYSTEM ABOUT DIALOG MODAL */}
      <AnimatePresence>
        {showAbout && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 select-none print:hidden"
            onClick={() => setShowAbout(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-100 flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
            {/* Visual Header */}
            <div className="bg-slate-900 text-white p-6 flex flex-col items-center gap-2 relative">
              <button 
                onClick={() => setShowAbout(false)}
                aria-label={t('Close')}
                className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors cursor-pointer text-base font-medium p-1"
              >
                ✕
              </button>
              
              {/* Scalable logo representation */}
              <div className="w-14 h-14 rounded-2xl bg-emerald-500 flex items-center justify-center text-3xl font-extrabold text-white shadow-xl">
                H
              </div>
              <h3 className="text-lg font-extrabold tracking-tight mt-2">Hussayni</h3>
              <p className="text-xs text-emerald-400 font-semibold uppercase tracking-wider">{t('HTML-First typesetting compiler')}</p>
            </div>

            {/* App Meta Info */}
            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-500 leading-relaxed text-center font-medium">
                {t('A 100% browser-based paginator and formatting typesetter designed for classical Arabic document structures. No external layout models or background databases are required.')}
              </p>

              <div className="border-t border-b border-slate-100 py-3.5 space-y-2 text-[11px] text-slate-500">
                <div className="flex justify-between">
                  <span>{t('Active Release Version:')}</span>
                  <span className="font-extrabold text-slate-800">v{APP_VERSION}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('Production Build Date:')}</span>
                  <span className="font-extrabold text-slate-800">{BUILD_DATE}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('Git commit:')}</span>
                  <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-700 font-extrabold">{COMMIT_HASH}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('Host Target Sandbox:')}</span>
                  <span className="font-extrabold text-slate-800 uppercase">{BUILD_ENV}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('Local connection:')}</span>
                  <span className="font-bold text-slate-700">
                    {pwa.isOffline ? `🔴 ${t('Offline Cache Mode')}` : `🟢 ${t('Secure Network Active')}`}
                  </span>
                </div>
              </div>

              <div className="text-center space-y-1.5">
                <p className="text-[10px] text-slate-400">
                  Copyright © 2026 Hussayni Typesetting Systems.
                </p>
                <a 
                  href="https://github.com/hussayni/compiler" 
                  target="_blank" 
                  rel="noreferrer"
                  className="text-xs font-bold text-emerald-600 hover:underline inline-flex items-center gap-1"
                >
                  <span>{t('Open GitHub Repository')}</span>
                  <ExternalLink size={11} />
                </a>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
};
