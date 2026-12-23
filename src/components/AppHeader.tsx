import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Plus,
  FolderOpen,
  Save,
  Loader2,
  CheckCircle2,
  Wifi,
  WifiOff,
  MoreVertical,
  ChevronDown,
  Download,
  Settings as SettingsIcon
} from 'lucide-react';
import { ThemeClasses } from '../utils/themes';
import type { UsePwaResult as PwaState } from '../utils/usePwa';
import { t } from '../i18n';

interface AppHeaderProps {
  themeClasses: ThemeClasses;
  showLibrary: boolean;
  isSplashTitle: boolean;
  docName: string;
  setDocName: (val: string) => void;
  isMobile: boolean;
  showFileMenu: boolean;
  setShowFileMenu: (val: boolean) => void;
  handleNew: () => void;
  handleOpenClick: () => void;
  setShowSaveToLibraryDialog: (val: boolean) => void;
  saveStatus: 'saved' | 'saving' | 'unsaved';
  pwa: PwaState;
  setShowExportModal: (val: boolean) => void;
  setShowSettings: (val: boolean) => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  themeClasses,
  showLibrary,
  isSplashTitle,
  docName,
  setDocName,
  isMobile,
  showFileMenu,
  setShowFileMenu,
  handleNew,
  handleOpenClick,
  setShowSaveToLibraryDialog,
  saveStatus,
  pwa,
  setShowExportModal,
  setShowSettings
}) => {
  return (
    <>
      {/* HEADER CONTROLS */}
      <header className={`h-[calc(3.5rem+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)] ${themeClasses.headerBg} flex items-center justify-between px-2 sm:px-6 shadow-md shrink-0 select-none print:hidden z-30 relative`}>
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1 mr-4">
          
          {/* Logo Button spacer - the actual icon is <AppIconButton>, a single persistent
              fixed-position element shared with LibraryScreen's top bar (see near the end of
              this component's JSX), so its color can animate continuously between the two
              instead of two separate buttons swapping instantly. This spacer just preserves the
              layout gap it used to occupy. */}
          <div className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" aria-hidden="true" />

          {/* App Title & Subtitle with 2-second Launch Fade Effect to Filename & Save Status.
              Wiped away left-to-right when opening the Library (clip boundary sweeps from the
              icon rightward), and revealed right-to-left when returning - the reverse sweep -
              so the icon reads as a stable anchor while only this content changes past it. */}
          <motion.div
            className="relative flex items-center min-w-0 flex-1"
            animate={{ clipPath: showLibrary ? 'inset(0 0 0 100%)' : 'inset(0 0 0 0%)' }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            style={{ pointerEvents: showLibrary ? 'none' : 'auto' }}
          >
            {/* Launch Splash Title: "Hussayni Editor" (0 to 2s, and again on return from Library) */}
            <div 
              className={`transition-all duration-700 ease-in-out select-none flex items-center ${
                isSplashTitle 
                  ? 'opacity-100 scale-100 pointer-events-auto' 
                  : 'opacity-0 scale-95 pointer-events-none absolute left-0 top-1/2 -translate-y-1/2'
              }`}
            >
              <h1 className="text-white font-extrabold text-sm sm:text-base leading-tight tracking-wide whitespace-nowrap">
                Hussayni Editor
              </h1>
            </div>

            {/* Filename (Cross-fades in after 2s) */}
            <div 
              className={`flex items-center gap-2 transition-all duration-700 ease-in-out min-w-0 flex-1 ${
                !isSplashTitle 
                  ? 'opacity-100 scale-100 pointer-events-auto' 
                  : 'opacity-0 scale-95 pointer-events-none absolute left-0 top-1/2 -translate-y-1/2'
              }`}
            >
              <input 
                type="text"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                style={{ 
                  width: `${Math.max(8, (docName || '').length + 1)}ch`
                }}
                className="bg-transparent text-white font-mono font-bold text-[11px] min-[400px]:text-xs sm:text-sm outline-none focus:border-b focus:border-emerald-400 p-0 m-0 truncate min-w-0 max-w-[110px] min-[360px]:max-w-[160px] min-[400px]:max-w-[210px] sm:max-w-[280px] md:max-w-[400px] lg:max-w-[550px] xl:max-w-[750px]"
                title={t('Click to rename document')}
                placeholder="Poem_Name"
              />
            </div>
          </motion.div>
        </div>

        {/* Workspace Quick Actions - fades/slides out in sync with the title/filename block's wipe
            above. NOTE: intentionally NOT using clip-path here (unlike the title blocks) - this
            wrapper contains the mobile File Actions dropdown, and clip-path on an ancestor clips
            any overflowing descendant (like an open dropdown) even when the clip region matches
            the box exactly, which made the dropdown invisible. */}
        <motion.div
          className="flex items-center gap-1 sm:gap-1.5 shrink-0"
          animate={{
            opacity: showLibrary ? 0 : (isSplashTitle ? 0.9 : 1),
            x: showLibrary ? 16 : 0
          }}
          transition={{ duration: 0.25, ease: 'easeInOut' }}
          style={{ pointerEvents: showLibrary ? 'none' : 'auto' }}
        >

          <div className="h-4 w-px bg-slate-700 mx-0.5 sm:mx-1 hidden sm:block"></div>

          {isMobile ? (
            /* Collapsible Mobile Actions Dropdown */
            <div className="relative mobile-file-menu-wrapper">
              <button
                onClick={() => setShowFileMenu(!showFileMenu)}
                className="p-1.5 min-[400px]:px-2 min-[400px]:py-1.5 hover:bg-white/10 rounded text-xs font-semibold transition-all duration-150 flex items-center gap-1 text-slate-200 cursor-pointer"
                title={t('File Actions')}
              >
                <MoreVertical size={14} className="text-slate-400" />
                <span className="hidden min-[400px]:inline">{t('File')}</span>
                <ChevronDown size={11} className={`transition-transform duration-150 ${showFileMenu ? 'rotate-180' : ''} hidden min-[400px]:inline`} />
              </button>
              <AnimatePresence>
                {showFileMenu && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -4 }}
                    transition={{ duration: 0.15, ease: 'easeOut' }}
                    className="absolute top-10 right-0 w-36 bg-slate-900 border border-slate-700/80 rounded-xl shadow-2xl p-1 z-50 text-slate-200 select-none"
                  >
                    <button
                      onClick={() => {
                        handleNew();
                        setShowFileMenu(false);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-white/10 rounded-lg text-xs font-semibold transition-all duration-150 flex items-center gap-2 cursor-pointer text-slate-200"
                    >
                      <Plus size={14} className="text-emerald-400" />
                      <span>{t('New')}</span>
                    </button>
                    <button
                      onClick={() => {
                        handleOpenClick();
                        setShowFileMenu(false);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-white/10 rounded-lg text-xs font-semibold transition-all duration-150 flex items-center gap-2 cursor-pointer text-slate-200"
                    >
                      <FolderOpen size={14} className="text-blue-400" />
                      <span>{t('Open')}</span>
                    </button>
                    <button
                      onClick={() => {
                        setShowSaveToLibraryDialog(true);
                        setShowFileMenu(false);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-white/10 rounded-lg text-xs font-semibold transition-all duration-150 flex items-center gap-2 cursor-pointer text-slate-200"
                    >
                      <Save size={14} className="text-amber-400" />
                      <span>{t('Save')}</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <>
              <button
                onClick={handleNew}
                className="px-2 py-1.5 sm:px-3 sm:py-1.5 hover:bg-white/10 rounded text-xs font-semibold transition-all duration-150 flex items-center gap-1.5 text-slate-200 cursor-pointer"
                title={t('Create a fresh workbook canvas')}
              >
                <Plus size={14} className="text-emerald-400" />
                <span className="hidden sm:inline">{t('New')}</span>
              </button>

              <button
                onClick={handleOpenClick}
                className="px-2 py-1.5 sm:px-3 sm:py-1.5 hover:bg-white/10 rounded text-xs font-semibold transition-all duration-150 flex items-center gap-1.5 text-slate-200 cursor-pointer"
                title={t('Upload custom text file with Hussayni tags')}
              >
                <FolderOpen size={14} className="text-blue-400" />
                <span className="hidden sm:inline">{t('Open')}</span>
              </button>

              <button
                onClick={() => setShowSaveToLibraryDialog(true)}
                className="px-2 py-1.5 sm:px-3 sm:py-1.5 hover:bg-white/10 rounded text-xs font-semibold transition-all duration-150 flex items-center gap-1.5 text-slate-200 cursor-pointer"
                title={t('Save this poem to the Hussayni Library (requires poem name, poet name, and date)')}
              >
                <Save size={14} className="text-amber-400" />
                <span className="hidden sm:inline">{t('Save')}</span>
              </button>
            </>
          )}

          <div className="h-4 w-px bg-slate-700 mx-0.5 sm:mx-1 hidden sm:block"></div>

          {/* Status Badges Group */}
          <div className="hidden md:flex items-center gap-1.5 shrink-0 select-none">
            {/* Save Status Badge */}
            <div className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900/90 border border-slate-700/80 shrink-0">
              {saveStatus === 'saving' && (
                <span className="text-amber-400 flex items-center gap-1 animate-pulse">
                  <Loader2 size={10} className="animate-spin" />
                  <span>{t('Saving…')}</span>
                </span>
              )}
              {saveStatus === 'saved' && (
                <span className="text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 size={10} />
                  <span>{t('Saved')}</span>
                </span>
              )}
              {saveStatus === 'unsaved' && (
                <span className="text-slate-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                  <span>{t('Unsaved')}</span>
                </span>
              )}
            </div>

            {/* Connection badge */}
            {pwa.isOffline ? (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 shrink-0">
                <WifiOff size={10} />
                <span>{t('Offline')}</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                <Wifi size={10} />
                <span>{t('Connected')}</span>
              </span>
            )}

            {/* Offline PWA Ready check */}
            {pwa.offlineReady && (
              <span className="text-[10px] text-slate-400 font-medium hidden lg:inline shrink-0">
                {t('(Cached)')}
              </span>
            )}
          </div>

          <div className="h-4 w-px bg-slate-700 mx-0.5 sm:mx-1 hidden md:block"></div>

          {/* PERSISTENT EXPORT ACTION BUTTON */}
          <button 
            onClick={() => setShowExportModal(true)}
            className="bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 p-1.5 min-[400px]:px-2.5 min-[400px]:py-1.5 sm:px-3.5 sm:py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1 sm:gap-1.5 shadow-md cursor-pointer shrink-0"
            title={t('Export compiled document to PDF or DOCX')}
          >
            <Download size={14} className="shrink-0" />
            <span className="font-black hidden min-[400px]:inline">{t('Export')}</span>
          </button>

          {/* SETTINGS GEAR ICON */}
          <button
            onClick={() => setShowSettings(true)}
            className="p-1.5 hover:bg-white/10 rounded-lg text-slate-300 hover:text-white transition-colors cursor-pointer"
            title={t('Settings')}
          >
            <SettingsIcon size={17} />
          </button>
        </motion.div>
      </header>
    </>
  );
};
