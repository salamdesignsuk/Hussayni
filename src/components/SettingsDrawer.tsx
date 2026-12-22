import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Plus,
  Minus,
  AlertCircle,
  Settings as SettingsIcon,
  Trash2,
  Download,
  Upload,
  Wifi,
  WifiOff,
  FileText,
  Copy,
  ChevronDown,
  BookOpen,
  Sun,
  Globe
} from 'lucide-react';
import { UserPreferences } from '../utils/documentModel';
import { ThemeClasses } from '../utils/themes';
import type { UsePwaResult as PwaState } from '../utils/usePwa';
import { ErrorLogEntry, clearErrors as clearErrorLog } from '../utils/errorLog';
import { isAppwriteConfigured } from '../utils/appwriteConfig';
import { formatRelativeTime } from '../utils/format';
import { copyText } from '../utils/clipboard';
import { APP_VERSION } from '../constants';

interface SettingsDrawerProps {
  showSettings: boolean;
  setShowSettings: (val: boolean) => void;
  setShowAbout: (val: boolean) => void;
  themeClasses: ThemeClasses;
  preferences: UserPreferences;
  setPreferences: React.Dispatch<React.SetStateAction<UserPreferences>>;
  storageUsage: number;
  handleExportPreferences: () => void;
  handleImportPreferencesClick: () => void;
  handleClearAllData: () => void;
  syncStatus: 'idle' | 'connecting' | 'connected' | 'error';
  syncActive: boolean;
  lastSyncedAt: string | null;
  syncUserEmail: string | null;
  syncErrorMsg: string;
  handleSignInWithGoogle: () => void;
  handleSignOut: () => void;
  errorLogEntries: ErrorLogEntry[];
  triggerToast: (msg: string) => void;
  pwa: PwaState;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  showSettings,
  setShowSettings,
  setShowAbout,
  themeClasses,
  preferences,
  setPreferences,
  storageUsage,
  handleExportPreferences,
  handleImportPreferencesClick,
  handleClearAllData,
  syncStatus,
  syncActive,
  lastSyncedAt,
  syncUserEmail,
  syncErrorMsg,
  handleSignInWithGoogle,
  handleSignOut,
  errorLogEntries,
  triggerToast,
  pwa
}) => {
  const [showHowToUse, setShowHowToUse] = useState<boolean>(false);
  const [showErrorLog, setShowErrorLog] = useState<boolean>(false);

  return (
    <>
      {/* SETTINGS PANEL DRAWERS */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[100] bg-slate-950/40 backdrop-blur-xs flex justify-end print:hidden select-none"
            onClick={() => setShowSettings(false)}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="w-full sm:w-[420px] bg-slate-50 shadow-2xl h-full flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
            {/* Drawer Header */}
            <div className={`${themeClasses.headerBg} px-5 py-4 flex items-center justify-between shrink-0 shadow-md`}>
              <div className="flex items-center gap-2">
                <SettingsIcon size={18} className="text-emerald-400" />
                <h3 className="text-base font-extrabold tracking-tight">Hussayni Settings</h3>
              </div>
              <button 
                onClick={() => setShowSettings(false)}
                className="hover:opacity-80 transition-opacity cursor-pointer text-base font-medium p-1"
              >
                ✕
              </button>
            </div>

            {/* Scrollable Panel Items arranged in structured sections */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              
              {/* SECTION 1: Application Language */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-2.5">
                <h4 className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Globe size={13} className="text-emerald-500" />
                  <span>Application Language</span>
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPreferences(p => ({ ...p, language: 'en' }))}
                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border cursor-pointer transition-all ${
                      (preferences.language || 'en') === 'en'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-500 shadow-2xs font-extrabold'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>English</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreferences(p => ({ ...p, language: 'ar' }))}
                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border cursor-pointer transition-all ${
                      preferences.language === 'ar'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-500 shadow-2xs font-extrabold'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>العربية</span>
                  </button>
                </div>
              </div>

              {/* SECTION 2: Visual Theme */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-2.5">
                <h4 className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Sun size={13} className="text-amber-500" />
                  <span>Visual Theme</span>
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'slate', name: 'Slate Gray', color: 'bg-slate-700' },
                    { id: 'warm', name: 'Warm Sepia', color: 'bg-amber-700' },
                    { id: 'dark', name: 'Cosmic Dark', color: 'bg-slate-950' },
                    { id: 'classic', name: 'Monochrome', color: 'bg-neutral-400' }
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setPreferences(p => ({ ...p, theme: t.id as any }))}
                      className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                        preferences.theme === t.id 
                          ? 'border-emerald-500 bg-emerald-50/20 text-slate-900 font-bold shadow-2xs' 
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 font-medium'
                      }`}
                    >
                      <span className={`w-3.5 h-3.5 rounded-full ${t.color} shrink-0`}></span>
                      <span className="text-xs">{t.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* SECTION 4: Page Footers & Numbers */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-3">
                <h4 className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText size={13} className="text-emerald-500" />
                  <span>Page Footers & Numbers</span>
                </h4>

                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-xs font-bold text-slate-800">Display Page Numbers</span>
                  <input 
                    type="checkbox"
                    checked={preferences.showPageNumber !== false}
                    onChange={(e) => setPreferences(p => ({ ...p, showPageNumber: e.target.checked }))}
                    className="w-4 h-4 text-emerald-600 bg-slate-100 border-slate-300 rounded focus:ring-emerald-500 cursor-pointer"
                  />
                </div>

                {/* Footer Font Size */}
                <div className="flex items-center justify-between py-1">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-slate-800">Footer Font Size</span>
                    <span className="text-[10px] text-slate-400">Footer text size</span>
                  </div>
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setPreferences(p => ({ ...p, footerFontSize: Math.max(10, (p.footerFontSize || 14) - 1) }))}
                      className="w-8 h-8 rounded-lg bg-white hover:bg-slate-200 active:bg-slate-300 text-slate-700 font-extrabold flex items-center justify-center transition-all cursor-pointer border border-slate-200 text-sm select-none"
                    >
                      <Minus size={13} />
                    </button>
                    <span className="text-xs font-extrabold text-slate-800 text-center px-1 min-w-[42px]">
                      {preferences.footerFontSize || 14}px
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreferences(p => ({ ...p, footerFontSize: Math.min(20, (p.footerFontSize || 14) + 1) }))}
                      className="w-8 h-8 rounded-lg bg-white hover:bg-slate-200 active:bg-slate-300 text-slate-700 font-extrabold flex items-center justify-center transition-all cursor-pointer border border-slate-200 text-sm select-none"
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                </div>

                {/* Numeral Style */}
                <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-slate-800">Numeral Style</span>
                    <span className="text-[10px] text-slate-400">Digits used in dates & page numbers</span>
                  </div>
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setPreferences(p => ({ ...p, useArabicNumerals: false }))}
                      className={`px-5 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                        !preferences.useArabicNumerals
                          ? 'bg-white text-emerald-700 shadow-2xs border border-slate-200/80'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      123
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreferences(p => ({ ...p, useArabicNumerals: true }))}
                      className={`px-5 py-1.5 rounded-lg text-sm font-extrabold transition-all cursor-pointer ${
                        preferences.useArabicNumerals
                          ? 'bg-white text-emerald-700 shadow-2xs border border-slate-200/80'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      ١٢٣
                    </button>
                  </div>
                </div>
              </div>

              {/* SECTION 5: Code Editor Preferences */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-3">
                <h4 className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <BookOpen size={13} className="text-amber-500" />
                  <span>Code Editor Preferences</span>
                </h4>
                
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-slate-800">Display Gutter Line Numbers</span>
                    <span className="text-[10px] text-slate-400">Left line number bar</span>
                  </div>
                  <input 
                    type="checkbox"
                    checked={preferences.showLineNumbers}
                    onChange={(e) => setPreferences(p => ({ ...p, showLineNumbers: e.target.checked }))}
                    className="w-4 h-4 text-emerald-600 bg-slate-100 border-slate-300 rounded focus:ring-emerald-500 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-slate-800">Colour-Coded Markup</span>
                    <span className="text-[10px] text-slate-400">Colour H, B, F and P lines in the editor</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={preferences.syntaxHighlight !== false}
                    onChange={(e) => setPreferences(p => ({ ...p, syntaxHighlight: e.target.checked }))}
                    className="w-4 h-4 text-emerald-600 bg-slate-100 border-slate-300 rounded focus:ring-emerald-500 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-slate-800">Display Compilation Log</span>
                    <span className="text-[10px] text-slate-400">Bottom error & syntax logger</span>
                  </div>
                  <input 
                    type="checkbox"
                    checked={preferences.showCompilationLog !== false}
                    onChange={(e) => setPreferences(p => ({ ...p, showCompilationLog: e.target.checked }))}
                    className="w-4 h-4 text-emerald-600 bg-slate-100 border-slate-300 rounded focus:ring-emerald-500 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-slate-800">Layout Validation Overlay</span>
                    <span className="text-[10px] text-slate-400">Debug boxes & metrics</span>
                  </div>
                  <input 
                    type="checkbox"
                    checked={preferences.showDebug}
                    onChange={(e) => setPreferences(p => ({ ...p, showDebug: e.target.checked }))}
                    className="w-4 h-4 text-emerald-600 bg-slate-100 border-slate-300 rounded focus:ring-emerald-500 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-slate-800">Editor Direction</span>
                    <span className="text-[10px] text-slate-400">RTL vs LTR typing alignment</span>
                  </div>
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setPreferences(p => ({ ...p, editorRtl: false }))}
                      className={`h-8 px-3 rounded-lg text-xs font-extrabold uppercase transition-all cursor-pointer ${
                        !preferences.editorRtl 
                          ? 'bg-white text-emerald-700 shadow-2xs border border-slate-200/80' 
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      LTR
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreferences(p => ({ ...p, editorRtl: true }))}
                      className={`h-8 px-3 rounded-lg text-xs font-extrabold uppercase transition-all cursor-pointer ${
                        preferences.editorRtl 
                          ? 'bg-white text-emerald-700 shadow-2xs border border-slate-200/80' 
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      RTL
                    </button>
                  </div>
                </div>

                {/* Editor Typing Font Size */}
                <div className="flex items-center justify-between py-1">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-slate-800">Editor Typing Font Size</span>
                    <span className="text-[10px] text-slate-400">Monospace editor size</span>
                  </div>
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setPreferences(p => ({ ...p, editorFontSize: Math.max(11, p.editorFontSize - 1) }))}
                      className="w-8 h-8 rounded-lg bg-white hover:bg-slate-200 active:bg-slate-300 text-slate-700 font-extrabold flex items-center justify-center transition-all cursor-pointer border border-slate-200 text-sm select-none"
                    >
                      <Minus size={13} />
                    </button>
                    <span className="text-xs font-extrabold text-slate-800 text-center px-1 min-w-[42px]">
                      {preferences.editorFontSize}px
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreferences(p => ({ ...p, editorFontSize: Math.min(20, p.editorFontSize + 1) }))}
                      className="w-8 h-8 rounded-lg bg-white hover:bg-slate-200 active:bg-slate-300 text-slate-700 font-extrabold flex items-center justify-center transition-all cursor-pointer border border-slate-200 text-sm select-none"
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                </div>
              </div>

              {/* SECTION 6a: How to Use Guide */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-3">
                <button
                  onClick={() => setShowHowToUse(!showHowToUse)}
                  className="w-full flex items-center justify-between text-left group cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700 uppercase tracking-wider group-hover:text-emerald-600 transition-colors">
                    <BookOpen size={13} className="text-slate-400 group-hover:text-emerald-500 transition-colors" />
                    <span>How to Use Guide</span>
                  </div>
                  <ChevronDown
                    size={13}
                    className={`text-slate-400 transition-transform duration-150 ${showHowToUse ? 'rotate-180' : ''}`}
                  />
                </button>

                {showHowToUse && (
                  <div className="bg-slate-50 p-3.5 rounded-xl text-xs text-slate-600 leading-relaxed border border-slate-100 space-y-2.5 animate-fade-in select-text">
                    <p className="font-bold text-slate-800">
                      Welcome to Hussayni Typesetter System
                    </p>
                    <p>
                      This system compiles specialized Arabic markup text into A4-sized paginated pages in real-time.
                    </p>
                    <div className="space-y-1.5 bg-white p-2.5 rounded-lg border border-slate-100">
                      <p className="font-extrabold text-[10px] text-slate-500 uppercase tracking-wide">Essential Markups</p>
                      <ul className="space-y-1.5 pl-0.5">
                        <li className="flex items-start gap-1.5">
                          <code className="bg-slate-100 px-1 py-0.5 rounded text-rose-600 font-extrabold text-[10px] shrink-0">H</code>
                          <span className="text-[11px] text-slate-500">Main Header/Title block. Renders bold centered display text.</span>
                        </li>
                        <li className="flex items-start gap-1.5">
                          <code className="bg-slate-100 px-1 py-0.5 rounded text-rose-600 font-extrabold text-[10px] shrink-0">B</code>
                          <span className="text-[11px] text-slate-500">Body text block. Renders RTL Arabic paragraphs/verses.</span>
                        </li>
                        <li className="flex items-start gap-1.5">
                          <code className="bg-slate-100 px-1 py-0.5 rounded text-rose-600 font-extrabold text-[10px] shrink-0">F</code>
                          <span className="text-[11px] text-slate-500">Subtitle/Commentary/Footnotes. Hidden in document exports.</span>
                        </li>
                        <li className="flex items-start gap-1.5">
                          <code className="bg-slate-100 px-1 py-0.5 rounded text-rose-600 font-extrabold text-[10px] shrink-0">P</code>
                          <span className="text-[11px] text-slate-500">Standalone line. Forces an immediate layout page break.</span>
                        </li>
                      </ul>
                      <p className="text-[10px] text-slate-400 pt-1">
                        Write the mark on its own line, then the text on the line(s) below it - e.g. <code className="bg-slate-100 px-1 rounded text-slate-600">H</code> then <code className="bg-slate-100 px-1 rounded text-slate-600">المستهل</code> on the next line.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* SECTION 6b: Data & Backup */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-3">
                <h4 className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Download size={13} className="text-emerald-500" />
                  <span>Data & Backup</span>
                </h4>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>App data:</span>
                    <span className="font-bold text-slate-700">{storageUsage} KB</span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Last backup:</span>
                    <span className="font-bold text-slate-700">{formatRelativeTime(preferences.lastBackupAt)}</span>
                  </div>

                  {/* Local backup reminder on/off */}
                  <div className="flex items-center justify-between py-1">
                    <span className="text-xs font-bold text-slate-800">Local Backup Reminder</span>
                    <input
                      type="checkbox"
                      checked={preferences.backupReminderEnabled !== false}
                      onChange={(e) => setPreferences(p => ({ ...p, backupReminderEnabled: e.target.checked }))}
                      className="w-4 h-4 text-emerald-600 bg-slate-100 border-slate-300 rounded focus:ring-emerald-500 cursor-pointer"
                    />
                  </div>

                  {/* Remind me every N days */}
                  <div className="flex items-center justify-between py-1">
                    <span className="text-xs font-bold text-slate-800">Remind Every</span>
                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setPreferences(p => ({ ...p, backupReminderDays: Math.max(1, (p.backupReminderDays ?? 5) - 1) }))}
                        className="w-8 h-8 rounded-lg bg-white hover:bg-slate-200 active:bg-slate-300 text-slate-700 font-extrabold flex items-center justify-center transition-all cursor-pointer border border-slate-200 text-sm select-none"
                      >
                        <Minus size={13} />
                      </button>
                      <span className="text-xs font-extrabold text-slate-800 text-center px-1 min-w-[42px]">
                        {preferences.backupReminderDays ?? 5}d
                      </span>
                      <button
                        type="button"
                        onClick={() => setPreferences(p => ({ ...p, backupReminderDays: Math.min(6, (p.backupReminderDays ?? 5) + 1) }))}
                        className="w-8 h-8 rounded-lg bg-white hover:bg-slate-200 active:bg-slate-300 text-slate-700 font-extrabold flex items-center justify-center transition-all cursor-pointer border border-slate-200 text-sm select-none"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={handleExportPreferences}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download size={13} />
                      <span>Back Up Now</span>
                    </button>
                    <button
                      onClick={handleImportPreferencesClick}
                      className="border border-slate-200 hover:bg-slate-50 text-slate-700 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload size={13} />
                      <span>Import Backup</span>
                    </button>
                  </div>

                  {/* Cloud sync - Appwrite Auth (Google Sign-In) + live replication of the
                      Library, scoped per signed-in user. See src/utils/appwriteSync.ts. */}
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800">Cloud Sync</span>
                      {syncStatus === 'connecting' && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-slate-100 text-slate-600 border border-slate-300">
                          Connecting…
                        </span>
                      )}
                      {syncStatus === 'connected' && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                          {syncActive ? 'Syncing…' : `Last synced: ${formatRelativeTime(lastSyncedAt).toLowerCase()}`}
                        </span>
                      )}
                    </div>
                    {!isAppwriteConfigured() ? (
                      <p className="text-[10px] text-slate-400">Not configured yet.</p>
                    ) : syncUserEmail ? (
                      <>
                        <p className="text-[10px] text-slate-500">Signed in as {syncUserEmail}</p>
                        <button
                          onClick={handleSignOut}
                          className="w-full border border-slate-200 hover:bg-slate-50 text-slate-700 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <WifiOff size={13} />
                          <span>Sign Out</span>
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={handleSignInWithGoogle}
                        className="w-full border border-slate-200 hover:bg-slate-50 text-slate-700 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Wifi size={13} />
                        <span>Sign in with Google</span>
                      </button>
                    )}
                    {syncStatus === 'error' && syncErrorMsg && (
                      <p className="text-[10px] text-rose-500">{syncErrorMsg}</p>
                    )}
                  </div>

                  <button
                    onClick={handleClearAllData}
                    className="w-full border border-rose-200 hover:bg-rose-50 text-rose-700 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>Factory Hard Reset (Wipe Cache)</span>
                  </button>
                </div>
              </div>

              {/* SECTION 6c: Error Log - lets a JS error be read directly on a device that
                  can't easily be remote-debugged (e.g. a phone with no USB access at hand) */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Error Log</span>
                  <input
                    type="checkbox"
                    checked={preferences.errorLogEnabled !== false}
                    onChange={(e) => setPreferences(p => ({ ...p, errorLogEnabled: e.target.checked }))}
                    className="w-4 h-4 text-emerald-600 bg-slate-100 border-slate-300 rounded focus:ring-emerald-500 cursor-pointer"
                  />
                </div>

                <button
                  onClick={() => setShowErrorLog(!showErrorLog)}
                  className="w-full flex items-center justify-between text-left group cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700 uppercase tracking-wider group-hover:text-emerald-600 transition-colors">
                    <AlertCircle size={13} className="text-slate-400 group-hover:text-emerald-500 transition-colors" />
                    <span>View Log</span>
                    {errorLogEntries.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                        {errorLogEntries.length}
                      </span>
                    )}
                  </div>
                  <ChevronDown
                    size={13}
                    className={`text-slate-400 transition-transform duration-150 ${showErrorLog ? 'rotate-180' : ''}`}
                  />
                </button>

                {showErrorLog && (
                  preferences.errorLogEnabled === false ? (
                    <p className="text-xs text-slate-400">Error logging is off.</p>
                  ) : errorLogEntries.length === 0 ? (
                    <p className="text-xs text-slate-400">No errors recorded.</p>
                  ) : (
                    <div className="space-y-2 animate-fade-in">
                      <div className="bg-slate-50 border border-slate-100 rounded-xl p-2 max-h-60 overflow-y-auto space-y-2 font-mono text-[10px] text-slate-600 select-text">
                        {errorLogEntries.map((entry, i) => (
                          <div key={i} className="border-b border-slate-100 pb-1.5 last:border-0 last:pb-0">
                            <p className="text-slate-400">{new Date(entry.time).toLocaleString([], { dateStyle: 'short', timeStyle: 'medium' })}</p>
                            <p className="text-rose-600 break-words">{entry.message}</p>
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={async () => {
                            const text = errorLogEntries.map(e => `${e.time}\n${e.message}${e.stack ? '\n' + e.stack : ''}`).join('\n\n');
                            const ok = await copyText(text);
                            triggerToast(ok ? 'Error log copied' : "Couldn't copy the error log - your browser blocked clipboard access");
                          }}
                          className="border border-slate-200 hover:bg-slate-50 text-slate-700 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Copy size={13} />
                          <span>Copy All</span>
                        </button>
                        <button
                          onClick={() => clearErrorLog()}
                          className="border border-rose-200 hover:bg-rose-50 text-rose-700 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 size={13} />
                          <span>Clear</span>
                        </button>
                      </div>
                    </div>
                  )
                )}
              </div>

              {/* SECTION 7: App Status & Updates (Bottom Section) */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-2.5 select-none text-[11px] text-slate-500">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <p className="font-extrabold text-xs text-slate-800">APP STATUS & UPDATES</p>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                    Up to Date
                  </span>
                </div>
                
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>App Engine:</span>
                    <button
                      type="button"
                      onClick={() => { setShowSettings(false); setShowAbout(true); }}
                      className="font-bold text-emerald-600 hover:underline cursor-pointer select-text"
                    >
                      v{APP_VERSION}
                    </button>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Installation State:</span>
                    <span className="font-bold text-slate-800">
                      {pwa.isInstalled ? 'Installed Native PWA' : 'Web Browser View'}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Offline Worker:</span>
                    <span className="font-bold text-slate-800">
                      {pwa.offlineReady ? 'Active Cache Ready' : 'Online Sync'}
                    </span>
                  </div>
                </div>

                {pwa.isInstallable && (
                  <button
                    onClick={pwa.installApp}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Download size={13} />
                    <span>Install Hussayni PWA App</span>
                  </button>
                )}
              </div>

            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
};
