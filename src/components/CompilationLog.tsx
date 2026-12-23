import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, CheckCircle, ChevronDown, Copy, Info, X } from 'lucide-react';
import { ValidationError } from '../utils/documentModel';
import { ThemeClasses } from '../utils/themes';
import { copyText } from '../utils/clipboard';
import { t, translateLogMessage, getLanguage, countLabel } from '../i18n';

interface CompilationLogProps {
  errors: ValidationError[];
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
  onHide: () => void;
  /** Selects the given 1-based source line in the editor. */
  onJumpToLine: (line: number) => void;
  storageUsage: number;
  themeClasses: ThemeClasses;
}

export const CompilationLog: React.FC<CompilationLogProps> = ({
  errors,
  isCollapsed,
  onToggleCollapsed,
  onHide,
  onJumpToLine,
  storageUsage,
  themeClasses
}) => {
  const errorCount = errors.filter(e => e.severity === 'error').length;
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const warningCount = errors.length - errorCount;
    const text = errors.length === 0
      ? 'Hussayni Compilation Log: no errors - valid markup syntax.'
      : [
          `Hussayni Compilation Log: ${errorCount} error(s), ${warningCount} warning(s)`,
          ...errors.map(err => `Line ${err.line} [${err.severity}]: ${err.message}`),
        ].join('\n');
    if (await copyText(text)) {
      setCopied(true);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), 1500);
    } else {
      console.warn('Could not copy the compilation log - clipboard access was blocked.');
    }
  };

  return (
    <div className={`${isCollapsed ? 'h-9' : 'h-44'} border-t flex flex-col shrink-0 ${themeClasses.validationBodyBg} transition-all duration-150 overflow-hidden`}>
      <div
        onClick={onToggleCollapsed}
        className={`px-4 py-2 text-[9px] font-bold uppercase tracking-wider flex items-center justify-between select-none ${themeClasses.validationHeaderBg} cursor-pointer hover:bg-black/5 dark:hover:bg-white/5`}
      >
        <div className="flex items-center gap-1.5">
          <ChevronDown size={11} className={`transition-transform duration-150 text-slate-400 ${isCollapsed ? '' : 'rotate-180'}`} />
          <span>{t('Hussayni Compilation Log')}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
            errorCount > 0
              ? themeClasses.validationErrorBg
              : `${themeClasses.validationSuccessText} bg-emerald-100/10`
          }`}>
            {getLanguage() === 'ar' ? countLabel(errorCount, 'error') : `${errorCount} Errors`}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className={`p-0.5 rounded cursor-pointer ${copied ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'}`}
            title={copied ? t('Copied!') : t('Copy log')}
            aria-label={t('Copy log')}
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onHide();
            }}
            className="text-slate-400 hover:text-slate-200 p-0.5 rounded cursor-pointer"
            title={t('Hide Log Panel')}
          >
            <X size={12} />
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <div className="flex-grow p-3.5 overflow-y-auto font-sans">
          {errors.length === 0 ? (
            <div className={`flex items-center gap-2 text-xs py-1 ${themeClasses.validationSuccessText}`}>
              <CheckCircle size={13} />
              <span>{t('Valid markup syntax! Live layout is successfully typeset.')}</span>
            </div>
          ) : (
            <div className="space-y-1">
              {errors.map((err, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => onJumpToLine(err.line)}
                  disabled={err.line < 1}
                  title={err.line >= 1 ? t('Go to line {n}', { n: err.line }) : undefined}
                  className={`w-full text-left flex items-start gap-2 text-xs rounded px-1 -mx-1 py-0.5 transition-colors enabled:cursor-pointer enabled:hover:bg-black/5 dark:enabled:hover:bg-white/5 ${
                    err.severity === 'error' ? 'text-rose-400' : 'text-amber-400'
                  }`}
                >
                  <AlertCircle size={13} className="shrink-0 mt-0.5" />
                  <span className={`px-1.5 rounded text-[9px] font-bold shrink-0 ${
                    err.severity === 'error' ? themeClasses.validationErrorBg : themeClasses.validationWarningBg
                  }`}>
                    {t('Line {n}', { n: err.line })}
                  </span>
                  <span className="font-medium truncate">{translateLogMessage(err.message)}</span>
                </button>
              ))}
            </div>
          )}

          {/* AUTOSAVE FEEDBACK LINE */}
          <div className={`flex items-center gap-1 text-[10px] mt-3 pt-2 border-t select-none ${themeClasses.autosaveText}`}>
            <Info size={11} />
            <span>{t('Autosave active. Cached locally: {n} KB.', { n: storageUsage })}</span>
          </div>
        </div>
      )}
    </div>
  );
};
