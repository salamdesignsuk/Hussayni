import React, { useState, useEffect, useRef, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  CheckCircle,
  Loader2,
  FileText,
  BookOpen
} from 'lucide-react';
import { parseMarkup } from './utils/parser';
import { paginateDocument } from './utils/paginator';
import { DocumentRenderer, HeaderOnlyRenderer, SourceClick } from './utils/renderer';
import { triggerSystemPrint } from './utils/pdfExport';
import { usePwa } from './utils/usePwa';
import { getDb, poemToRecentDocument, poemToDeletedDocument } from './utils/db';
import {
  startCapturing as startCapturingErrors,
  stopCapturing as stopCapturingErrors,
  getErrors as getErrorLogEntries,
  subscribe as subscribeErrorLog,
  ErrorLogEntry
} from './utils/errorLog';
import { isAppwriteConfigured } from './utils/appwriteConfig';
import {
  ParsedPage,
  ValidationError,
  UserPreferences,
  DEFAULT_PREFERENCES,
  RecentDocument,
  DeletedDocument,
  SETTINGS_UPDATED_AT_KEY,
  pickSyncedPreferences,
  syncedPreferencesKey
} from './utils/documentModel';
import { THEMES } from './utils/themes';
import { getFormattedTimestamp } from './utils/format';
import { resolveSourceLine, getLineRange } from './utils/sourceLines';
import { footerLeftText } from './utils/hijriDate';
import { getPreviewFitZoom } from './utils/fitZoom';
import { setLanguage, t } from './i18n';
import { APP_VERSION, DEFAULT_MARKUP } from './constants';
import { MobileFooterSheet } from './components/MobileFooterSheet';
import { DesktopFooterToolbar } from './components/DesktopFooterToolbar';
import { MobileBottomToolbar } from './components/MobileBottomToolbar';
import { MobilePreviewToolbar, ActivePopup } from './components/MobilePreviewToolbar';
import { DesktopPreviewToolbar } from './components/DesktopPreviewToolbar';
import { DesktopEditorToolbar } from './components/DesktopEditorToolbar';
import { AppIconButton } from './components/AppIconButton';
import { AppHeader } from './components/AppHeader';
import { MarkupEditor, EDITOR_LINE_HEIGHT } from './components/MarkupEditor';
import { CompilationLog } from './components/CompilationLog';
import { ConfirmDialog, ConfirmConfig } from './components/ConfirmDialog';
import { PrintSettingsDialog } from './components/PrintSettingsDialog';
import {
  LibraryScreen,
  PoemPreviewScreen,
  SaveToLibraryDialog,
  RenamePoemDialog,
  SettingsDrawer,
  ExportModal,
  AboutDialog,
  preloadDeferredUi
} from './lazyComponents';

// Desktop only: keeps the pages clear of the floating toolbars on both sides of the preview
// (each bar is 68px wide and sits 24px in from the pane edge, so 104px leaves a 12px gap).
const PREVIEW_SIDE_PADDING = 'lg:px-[104px]';

// Cloud sync pulls in the Appwrite SDK and RxDB's replication plugin - loaded on demand only.
const loadSync = () => import('./utils/appwriteSync');

// Stays true once `flag` has been true, so a lazily-loaded overlay is only fetched the first time
// it is opened, then stays mounted so its own exit animation can still play when it closes.
const useOpenedOnce = (flag: boolean): boolean => {
  const [opened, setOpened] = useState(flag);
  useEffect(() => {
    if (flag) setOpened(true);
  }, [flag]);
  return opened || flag;
};

export default function App() {
  // PWA & Connection Manager Hook
  const pwa = usePwa();

  // Document & Code States
  const [code, setCode] = useState<string>(() => {
    const saved = localStorage.getItem('hussayni_markup');
    return saved !== null ? saved : DEFAULT_MARKUP;
  });

  const [docName, setDocName] = useState<string>(() => {
    return localStorage.getItem('hussayni_doc_name') || 'Poem_Name';
  });

  // Custom page footer texts
  const [yearText, setYearText] = useState<string>(() => {
    return localStorage.getItem('hussayni_year') || '';
  });

  const [poetNameText, setPoetNameText] = useState<string>(() => {
    return localStorage.getItem('hussayni_poet_name') || '';
  });

  // Occasion / Person / Date / Event name - optional poem metadata set via the Save to Library
  // dialog (see src/utils/persons.ts for the Person lookup and auto-fill logic).
  const [occasion, setOccasion] = useState<'birth' | 'martyrdom' | undefined>(undefined);
  const [person, setPerson] = useState<string | undefined>(undefined);
  const [date, setDate] = useState<string | undefined>(undefined); // day digits only
  // Hijri month 1-12 - set in the Save dialog or the footer settings, and kept across reloads
  // like the footer year.
  const [month, setMonth] = useState<number | undefined>(() => {
    const m = parseInt(localStorage.getItem('hussayni_month') || '', 10);
    return m >= 1 && m <= 12 ? m : undefined;
  });
  const [eventName, setEventName] = useState<string | undefined>(undefined);

// Recent Documents List (Library "Unsaved" tab) - backed by RxDB (src/utils/db.ts), populated
  // reactively below rather than read synchronously from storage at init.
  const [draftPoems, setDraftPoems] = useState<RecentDocument[]>([]);

  // Explicitly saved poems (Library "Saved" tab) - backed by RxDB, same as above.
  const [savedPoems, setSavedPoems] = useState<RecentDocument[]>([]);

  // Recently Deleted bin (Library "Deleted" tab) - purged after 30 days, see effect below.
  // Backed by RxDB, same as above.
  const [deletedPoems, setDeletedPoems] = useState<DeletedDocument[]>([]);

  // Subscribe to RxDB's reactive queries for each Library tab. Runs once on mount; RxDB itself
  // handles cross-tab and cross-write updates, so these subscriptions stay live for the app's
  // lifetime and don't need to be re-created on every save/delete/rename.
  useEffect(() => {
    let savedSub: { unsubscribe: () => void } | null = null;
    let unsavedSub: { unsubscribe: () => void } | null = null;
    let deletedSub: { unsubscribe: () => void } | null = null;

    getDb().then(async (db) => {
      if ('storage' in navigator && 'persist' in navigator.storage) {
        navigator.storage.persist().catch(() => {});
      }

      savedSub = db.poems.find({ selector: { status: 'saved' } }).$.subscribe(
        docs => setSavedPoems(docs.map(d => poemToRecentDocument(d.toJSON()))),
        err => console.error('Saved poems subscription failed:', err)
      );
      unsavedSub = db.poems.find({ selector: { status: 'unsaved' } }).$.subscribe(
        docs => setDraftPoems(docs.map(d => poemToRecentDocument(d.toJSON()))),
        err => console.error('Draft poems subscription failed:', err)
      );
      deletedSub = db.poems.find({ selector: { status: 'deleted' } }).$.subscribe(
        docs => setDeletedPoems(docs.map(d => poemToDeletedDocument(d.toJSON()))),
        err => console.error('Deleted poems subscription failed:', err)
      );
    }).catch(err => console.error('Failed to initialize Library subscriptions:', err));

    return () => {
      savedSub?.unsubscribe();
      unsavedSub?.unsubscribe();
      deletedSub?.unsubscribe();
    };
  }, []);

  const [showLibrary, setShowLibrary] = useState<boolean>(false);
  const [previewDoc, setPreviewDoc] = useState<RecentDocument | null>(null);
  const [previewPages, setPreviewPages] = useState<ParsedPage[]>([]);
  const [pendingPdfExport, setPendingPdfExport] = useState<boolean>(false);
  const [showSaveToLibraryDialog, setShowSaveToLibraryDialog] = useState<boolean>(false);
  const [libraryIconGlow, setLibraryIconGlow] = useState<'none' | 'orange'>('none');
  const [renameTarget, setRenameTarget] = useState<{ doc: RecentDocument; list: 'saved' | 'unsaved' } | null>(null);

  // Appwrite sign-in / sync state (see src/utils/appwriteSync.ts)
  const [syncUserEmail, setSyncUserEmail] = useState<string | null>(null);
  // The signed-in user's Appwrite ID, written onto every poem saved while connected so the
  // server-side Function can assign that user as the document's owner (see
  // appwrite-functions/set-poem-permissions and the per-user-privacy plan).
  const [syncUserId, setSyncUserId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [syncErrorMsg, setSyncErrorMsg] = useState<string>('');
  // Drives the "Last sync status" line in the Cloud Sync panel - updated via connectSync's
  // onSynced/onActiveChange callbacks rather than a plain static "Connected" badge.
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncActive, setSyncActive] = useState<boolean>(false);

  // On load, check whether an Appwrite session already exists (covers both a returning signed-in
  // user and the redirect back from signInWithGoogle's full-page OAuth flow) and auto-connect
  // sync if so.
  useEffect(() => {
    if (!isAppwriteConfigured()) return;
    loadSync().then(async ({ getCurrentUser, connectSync }) => {
      const user = await getCurrentUser();
      if (!user) return;
      setSyncUserEmail(user.email);
      setSyncUserId(user.$id);
      setSyncStatus('connecting');
      try {
        await connectSync({
          onSynced: () => setLastSyncedAt(new Date().toISOString()),
          onActiveChange: setSyncActive,
        });
        setSyncStatus('connected');
      } catch (err) {
        setSyncStatus('error');
        setSyncErrorMsg(err instanceof Error ? err.message : 'Failed to connect sync');
      }
    }).catch(err => {
      setSyncStatus('error');
      setSyncErrorMsg(err instanceof Error ? err.message : 'Failed to load sync');
    });
  }, []);

  const handleSignInWithGoogle = () => {
    loadSync().then(m => m.signInWithGoogle());
  };

  const handleSignOut = async () => {
    const { signOut: signOutAppwrite } = await loadSync();
    await signOutAppwrite();
    setSyncUserEmail(null);
    setSyncUserId(null);
    setSyncStatus('idle');
    setLastSyncedAt(null);
    setSyncActive(false);
    triggerToast(t('Signed out'));
  };

  // User Preferences State
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    const saved = localStorage.getItem('hussayni_preferences');
    const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 1024;
    
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // On mobile viewport, default showLineNumbers to false unless explicitly saved as a custom preference
        if (isMobileViewport && parsed.showLineNumbers === undefined) {
          parsed.showLineNumbers = false;
        }
        return { 
          ...DEFAULT_PREFERENCES, 
          ...(isMobileViewport ? { showLineNumbers: false, zoom: 50 } : {}), 
          ...parsed 
        };
      } catch (e) {
        return isMobileViewport ? { ...DEFAULT_PREFERENCES, showLineNumbers: false, zoom: 50 } : DEFAULT_PREFERENCES;
      }
    }
    return isMobileViewport ? { ...DEFAULT_PREFERENCES, showLineNumbers: false, zoom: 50 } : DEFAULT_PREFERENCES;
  });

  // --- Settings sync (Appwrite account preferences) ---
  // The newest side wins: the local change time (SETTINGS_UPDATED_AT_KEY) is compared with the
  // account's. Device-only settings (zoom, line numbers, last backup) are never synced.
  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;
  // Fingerprint of the settings as last pulled from / pushed to the account; null until the
  // first pull after sign-in, so nothing is pushed before the account's copy is known.
  const cloudSettingsKeyRef = useRef<string | null>(null);
  // Fingerprint of the settings as last stored locally, to spot real local changes.
  const localSettingsKeyRef = useRef(syncedPreferencesKey(preferences));

  const pullSettings = async () => {
    try {
      const { fetchRemoteSettings, pushRemoteSettings } = await loadSync();
      const remote = await fetchRemoteSettings();
      const localAt = localStorage.getItem(SETTINGS_UPDATED_AT_KEY) || '';
      if (remote && remote.updatedAt > localAt) {
        const merged = { ...preferencesRef.current, ...pickSyncedPreferences(remote.settings) };
        cloudSettingsKeyRef.current = syncedPreferencesKey(merged);
        localStorage.setItem(SETTINGS_UPDATED_AT_KEY, remote.updatedAt);
        setPreferences(merged);
        return;
      }
      const localKey = syncedPreferencesKey(preferencesRef.current);
      if (!remote || syncedPreferencesKey(remote.settings) !== localKey) {
        const at = localAt || new Date().toISOString();
        localStorage.setItem(SETTINGS_UPDATED_AT_KEY, at);
        await pushRemoteSettings(pickSyncedPreferences(preferencesRef.current), at);
      }
      cloudSettingsKeyRef.current = localKey;
    } catch (err) {
      console.error('Settings sync failed:', err);
    }
  };

  // Pull on sign-in, and again whenever the app comes back to the foreground, so a change made
  // on another device shows up without a reload.
  useEffect(() => {
    if (!syncUserId) {
      cloudSettingsKeyRef.current = null;
      return;
    }
    pullSettings();
    const onVisible = () => { if (document.visibilityState === 'visible') pullSettings(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [syncUserId]);

  // Push local changes to the account (debounced, so a stepper being tapped sends once).
  useEffect(() => {
    if (!syncUserId || cloudSettingsKeyRef.current === null) return;
    const key = syncedPreferencesKey(preferences);
    if (key === cloudSettingsKeyRef.current) return;
    const timer = setTimeout(async () => {
      try {
        const { pushRemoteSettings } = await loadSync();
        const at = localStorage.getItem(SETTINGS_UPDATED_AT_KEY) || new Date().toISOString();
        await pushRemoteSettings(pickSyncedPreferences(preferences), at);
        cloudSettingsKeyRef.current = key;
      } catch (err) {
        console.error('Settings sync failed:', err);
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [preferences, syncUserId]);

  // UI language (Settings > Language): set before any child renders, so t() and the label
  // helpers everywhere use it on this render (see src/i18n).
  setLanguage(preferences.language);
  useEffect(() => {
    document.documentElement.lang = preferences.language === 'ar' ? 'ar' : 'en';
  }, [preferences.language]);

  // Left footer: the month (when "Month" is on) and the year (when set).
  const leftFooterText = footerLeftText(yearText, month, preferences.showFooterMonth, preferences.footerMonthLanguage);

  // Mobile Preview Active Popup type
  const [activePreviewPopup, setActivePreviewPopup] = useState<ActivePopup>('none');
  const isPreviewPopupOpen = activePreviewPopup !== 'none';

  // Desktop Editor Resizable Width (Minimum 450px)
  const [editorWidth, setEditorWidth] = useState<number>(450);
  const [isResizing, setIsResizing] = useState<boolean>(false);

  const handleMouseDownResizer = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = Math.max(450, Math.min(e.clientX, window.innerWidth - 320));
      setEditorWidth(newWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  // Launch Title Splash state: title appears on launch for 2 seconds then smoothly cross-fades to current filename
  const [isSplashTitle, setIsSplashTitle] = useState<boolean>(true);
  // Document save status state: 'saved' | 'saving' | 'unsaved'
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const [lastSavedMarkup, setLastSavedMarkup] = useState<string>('');
  // Mobile Footer Settings Bottom Sheet state
  const [showMobileFooterSheet, setShowMobileFooterSheet] = useState<boolean>(false);

  useEffect(() => {
    // Show the splash title - on first load, and again whenever returning to
    // the editor from the Library - then cross-fade to the filename after 2s.
    if (showLibrary) return undefined;
    setIsSplashTitle(true);
    const timer = setTimeout(() => {
      setIsSplashTitle(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, [showLibrary]);

  // Layout and compiled pages
  const [pages, setPages] = useState<ParsedPage[]>([]);
  const [errors, setErrors] = useState<ValidationError[]>([]);
  const [isPaginating, setIsPaginating] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');
  const [isMobile, setIsMobile] = useState<boolean>(false);
  const [vvHeight, setVvHeight] = useState<number | null>(null);
  const [isEditorFocused, setIsEditorFocused] = useState<boolean>(false);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!isMobile) {
      setVvHeight(null);
      return;
    }
    const vv = window.visualViewport;
    if (!vv) return;

    const handleVvChange = () => {
      setVvHeight(vv.height);
    };

    vv.addEventListener('resize', handleVvChange);
    vv.addEventListener('scroll', handleVvChange);
    handleVvChange();

    return () => {
      vv.removeEventListener('resize', handleVvChange);
      vv.removeEventListener('scroll', handleVvChange);
    };
  }, [isMobile]);

  const isKeyboardActive = isMobile && (isEditorFocused || (vvHeight !== null && (window.innerHeight - vvHeight > 100)));

  // Interactive Overlays
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showAbout, setShowAbout] = useState<boolean>(false);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);
  const [errorLogEntries, setErrorLogEntries] = useState<ErrorLogEntry[]>(() => getErrorLogEntries());
  const [showFileMenu, setShowFileMenu] = useState<boolean>(false);
  const [isLogCollapsed, setIsLogCollapsed] = useState<boolean>(() => {
    return typeof window !== 'undefined' && window.innerWidth < 1024;
  });
  const [confirmConfig, setConfirmConfig] = useState<ConfirmConfig | null>(null);
  const [showPrintToast, setShowPrintToast] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string>('');
  const toastQueueRef = useRef<string[]>([]);
  const toastShowingRef = useRef<boolean>(false);
  const [isGeneratingDocx, setIsGeneratingDocx] = useState<boolean>(false);

  // Storage KB estimation
  const [storageUsage, setStorageUsage] = useState<number>(0);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const settingsInputRef = useRef<HTMLInputElement>(null);

  // Recalculate localStorage usage
  const updateStorageUsage = () => {
    let totalBytes = 0;
    for (let key in localStorage) {
      if (localStorage.hasOwnProperty(key)) {
        totalBytes += (key.length + (localStorage.getItem(key) || '').length) * 2;
      }
    }
    setStorageUsage(Math.round((totalBytes / 1024) * 100) / 100);
  };

  // Extract headers for Header-Only output mode
  const extractedHeaders = React.useMemo(() => {
    const parsed = parseMarkup(code, preferences.separatorStyle);
    const list = parsed.tokens
      .filter(t => t.type === 'H')
      .map(t => t.text.trim())
      .filter(Boolean);
    return list.length > 0 ? list : (docName ? [docName] : []);
  }, [code, docName, preferences.separatorStyle]);

  // Close the mobile File menu when tapping/clicking anywhere outside it
  useEffect(() => {
    if (!showFileMenu) return undefined;
    const handleOutsidePointer = (e: PointerEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.mobile-file-menu-wrapper')) {
        setShowFileMenu(false);
      }
    };
    document.addEventListener('pointerdown', handleOutsidePointer);
    return () => document.removeEventListener('pointerdown', handleOutsidePointer);
  }, [showFileMenu]);

  // Purge Recently Deleted poems older than 30 days, once on load. This timer never resets -
  // it's measured from the moment the poem was deleted (deletedAt), not touched again after.
  useEffect(() => {
    const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    getDb().then(async (db) => {
      const expired = await db.poems.find({ selector: { status: 'deleted' } }).exec();
      const toRemove = expired.filter(d => now - new Date(d.deletedAt || d.updatedAt).getTime() >= THIRTY_DAYS_MS);
      await Promise.all(toRemove.map(d => d.remove()));
    });
  }, []);

  // Purge Drafts older than 30 days, once on load. Unlike the Deleted bin, this timer resets
  // every time the draft is re-saved (lastSaved is bumped on every autosave), so an actively
  // edited draft never expires - only one abandoned for a full 30 days is removed.
  useEffect(() => {
    const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    getDb().then(async (db) => {
      const drafts = await db.poems.find({ selector: { status: 'unsaved' } }).exec();
      const toRemove = drafts.filter(d => now - new Date(d.lastSaved).getTime() >= THIRTY_DAYS_MS);
      await Promise.all(toRemove.map(d => d.remove()));
    });
  }, []);

  // Open the Library: hide the background scrollbar immediately (so its
  // removal doesn't visibly jump mid-animation), then let the transition
  // play on the next frame. Restoring the scrollbar on close is handled by
  // the AnimatePresence onExitComplete callback, once the close transition
  // has fully finished - see the Library render block.
  const handleOpenLibrary = () => {
    document.body.style.overflow = 'hidden';
    // Clears any lingering orange save-glow (fading it away via the button's own
    // transition-shadow) rather than showing a glow of its own.
    setLibraryIconGlow('none');
    requestAnimationFrame(() => setShowLibrary(true));
  };

  // Asynchronous Pagination triggered by content or preference updates
  useEffect(() => {
    let active = true;

    const updateLayout = async () => {
      setIsPaginating(true);
      
      const parsed = parseMarkup(code, preferences.separatorStyle);
      if (!active) return;
      
      setErrors(parsed.errors);

      // Pass userPreferences into the HTML typesetter layout engine
      const { pages: solvedPages, warnings: layoutWarnings } = await paginateDocument(parsed.documentItems, preferences);
      if (!active) return;

      setPages(solvedPages);
      setErrors([...parsed.errors, ...layoutWarnings]);
      setIsPaginating(false);
    };

    updateLayout();

    return () => {
      active = false;
    };
  }, [code, preferences.minFontSize, preferences.maxFontSize, preferences.paragraphSpacing, preferences.separatorStyle]);

  // Paginate whichever Library poem is currently open in the read-only preview
  useEffect(() => {
    if (!previewDoc) {
      setPreviewPages([]);
      return;
    }
    let active = true;

    (async () => {
      const parsed = parseMarkup(previewDoc.markup, preferences.separatorStyle);
      const { pages: solvedPages } = await paginateDocument(parsed.documentItems, preferences);
      if (active) setPreviewPages(solvedPages);
    })();

    return () => {
      active = false;
    };
  }, [previewDoc, preferences.minFontSize, preferences.maxFontSize, preferences.paragraphSpacing, preferences.separatorStyle]);

  // When PDF export is triggered from the Library list (not the preview screen itself),
  // wait for the newly-opened preview's pagination to finish before printing it.
  useEffect(() => {
    if (pendingPdfExport && previewDoc && previewPages.length > 0) {
      setPendingPdfExport(false);
      const originalTitle = document.title;
      document.title = previewDoc.name.replace(/\s+/g, '_');
      setTimeout(() => {
        triggerSystemPrint(
          () => {},
          () => { document.title = originalTitle; }
        );
      }, 150);
    }
  }, [pendingPdfExport, previewDoc, previewPages]);

  // Track modifications for save status
  useEffect(() => {
    if (lastSavedMarkup && (code !== lastSavedMarkup)) {
      setSaveStatus('unsaved');
    }
  }, [code, docName, yearText, poetNameText]);

  // Persist content & updates to Local Storage (Autosave)
  useEffect(() => {
    const timer = setTimeout(() => {
      setSaveStatus('saving');
      localStorage.setItem('hussayni_markup', code);
      localStorage.setItem('hussayni_doc_name', docName);
      localStorage.setItem('hussayni_year', yearText);
      if (month) localStorage.setItem('hussayni_month', String(month));
      else localStorage.removeItem('hussayni_month');
      localStorage.setItem('hussayni_poet_name', poetNameText);
      
      const now = new Date();
      localStorage.setItem('hussayni_autosave_time', now.toISOString());
      updateStorageUsage();
      setLastSavedMarkup(code);

      setTimeout(() => {
        setSaveStatus('saved');
      }, 350);
    }, 1000);

    return () => clearTimeout(timer);
  }, [code, docName, yearText, month, poetNameText]);

  // Persist preferences to Local Storage
  useEffect(() => {
    localStorage.setItem('hussayni_preferences', JSON.stringify(preferences));
    // Stamp the change time for settings sync - but not when the change came from the account.
    const settingsKey = syncedPreferencesKey(preferences);
    if (settingsKey !== localSettingsKeyRef.current) {
      localSettingsKeyRef.current = settingsKey;
      if (settingsKey !== cloudSettingsKeyRef.current) {
        localStorage.setItem(SETTINGS_UPDATED_AT_KEY, new Date().toISOString());
      }
    }
    updateStorageUsage();
  }, [preferences]);

  // Auto-fit zoom (the default): keep the preview's pages fitted to the pane's width - on load,
  // on window/editor resize, on H/P switch and when the mobile Preview tab opens - until the user
  // zooms by hand with -/+. Pressing the zoom value turns it back on (see the preview toolbars).
  const hasPages = pages.length > 0;
  useEffect(() => {
    if (preferences.zoomAutoFit === false) return;
    const section = document.getElementById('preview-section');
    if (!section) return;
    const headerMode = preferences.outputMode === 'H';
    const fit = () => {
      const zoom = getPreviewFitZoom(headerMode);
      if (zoom === null) return;
      setPreferences(p => {
        if (p.zoomAutoFit === false) return p;
        if ((headerMode ? p.zoomH : p.zoomP) === zoom) return p;
        return headerMode ? { ...p, zoomH: zoom } : { ...p, zoomP: zoom };
      });
    };
    fit();
    // Again once the H/P switch animation has mounted the new view.
    const timer = setTimeout(fit, 250);
    const observer = new ResizeObserver(fit);
    observer.observe(section);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [preferences.zoomAutoFit, preferences.outputMode, hasPages, activeTab]);

  // The app theme is no longer selectable (Settings' theme picker was removed): keep it on the
  // default, also if a backup import or the account's settings bring another one in.
  useEffect(() => {
    if (preferences.theme !== DEFAULT_PREFERENCES.theme) {
      setPreferences(p => ({ ...p, theme: DEFAULT_PREFERENCES.theme }));
    }
  }, [preferences.theme]);

  // Dynamic theme-color meta tag update for Android PWA / status bar and navigation bar sync
  useEffect(() => {
    let themeColor = '#020617'; // default slate (slate-950)
    if (preferences.theme === 'warm') themeColor = '#3e2723';
    else if (preferences.theme === 'dark') themeColor = '#030712';
    else if (preferences.theme === 'classic') themeColor = '#171717';

    // Update the meta theme-color tag in document head
    let metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (!metaThemeColor) {
      metaThemeColor = document.createElement('meta');
      metaThemeColor.setAttribute('name', 'theme-color');
      document.getElementsByTagName('head')[0].appendChild(metaThemeColor);
    }
    metaThemeColor.setAttribute('content', themeColor);
  }, [preferences.theme]);

  // Start/stop the in-app error log (Settings) based on its preference toggle - lets any JS
  // error, including one that fails silently on a device we can't remote-debug, be read
  // directly on that device rather than requiring console access.
  useEffect(() => {
    if (preferences.errorLogEnabled === true) { // off by default
      startCapturingErrors();
    } else {
      stopCapturingErrors();
    }
  }, [preferences.errorLogEnabled]);

  // Keep the Settings Error Log panel's list in sync with newly captured errors.
  useEffect(() => {
    return subscribeErrorLog(() => setErrorLogEntries(getErrorLogEntries()));
  }, []);

  // Open a Library (Saved or Unsaved) poem in the main editor
  const handleOpenLibraryDocInEditor = (doc: RecentDocument) => {
    setConfirmConfig({
      title: t("Open in Editor?"),
      message: t('Your current unsaved work will be saved to Drafts.\nOpen "{name}" in the editor?', { name: doc.name }),
      onConfirm: () => {
        setDocName(doc.name);
        setCode(doc.markup);
        setYearText(doc.year || '');
        setPoetNameText(doc.poetName || '');
        // Bring the rest of the poem's details along too, so the footer month matches and
        // saving it again doesn't wipe its occasion/person/date.
        setOccasion(doc.occasion);
        setPerson(doc.person);
        setDate(doc.date);
        setMonth(doc.month);
        setEventName(doc.eventName);
        setShowLibrary(false);
        setPreviewDoc(null);
        triggerToast(t('Opened "{name}" successfully', { name: doc.name }));
      }
    });
  };

  // Move a poem from either the Saved or Unsaved Library list into the
  // Recently Deleted bin (confirmed first - deletion is never immediate).
  const handleDeleteLibraryDoc = (doc: RecentDocument, list: 'saved' | 'unsaved') => {
    setConfirmConfig({
      title: t("Delete poem?"),
      message: t('Deleted poems are cleared every 30 days.\nMove "{name}" to Recently Deleted?', { name: doc.name }),
      onConfirm: () => {
        getDb().then(async (db) => {
          const now = new Date().toISOString();
          const rxDoc = await db.poems.findOne(doc.id).exec();
          if (!rxDoc) return;
          await rxDoc.patch({
            status: 'deleted',
            updatedAt: now,
            deletedAt: now,
            sourceList: list,
          });
        });

        if (previewDoc?.id === doc.id) setPreviewDoc(null);
        triggerToast(t('"{name}" moved to Recently Deleted', { name: doc.name }));
      }
    });
  };

  // Restore a poem from the Recently Deleted bin back to its original list
  const handleRestoreDeletedDoc = (doc: DeletedDocument) => {
    getDb().then(async (db) => {
      const rxDoc = await db.poems.findOne(doc.id).exec();
      if (!rxDoc) return;
      await rxDoc.patch({
        status: doc.sourceList,
        updatedAt: new Date().toISOString(),
      });
    });
    triggerToast(t('"{name}" restored', { name: doc.name }));
  };

  // Permanently remove a poem from the Recently Deleted bin (confirmed - irreversible)
  const handlePermanentlyDeleteDoc = (doc: DeletedDocument) => {
    setConfirmConfig({
      title: t("Delete forever?"),
      message: t('This cannot be undone.\nPermanently delete "{name}"?', { name: doc.name }),
      onConfirm: () => {
        getDb().then(async (db) => {
          const rxDoc = await db.poems.findOne(doc.id).exec();
          await rxDoc?.remove();
        });
        if (isAppwriteConfigured()) {
          loadSync().then(m => m.hardDeleteRemotePoem(doc.id));
        }
        triggerToast(t('"{name}" permanently deleted', { name: doc.name }));
      }
    });
  };

  // Update a Saved/Unsaved poem's name, poet name, year, and occasion/person/date/event
  // metadata without opening it in the editor
  const handleRenamePoem = (
    newName: string,
    newPoet: string,
    newYear: string,
    newOccasion: 'birth' | 'martyrdom' | undefined,
    newPerson: string | undefined,
    newDate: string | undefined,
    newMonth: number | undefined,
    newEventName: string | undefined
  ) => {
    if (!renameTarget) return;
    const { doc, list } = renameTarget;

    getDb().then(async (db) => {
      const rxDoc = await db.poems.findOne(doc.id).exec();
      if (!rxDoc) return;
      await rxDoc.patch({
        name: newName.trim() || doc.name,
        poetName: newPoet,
        year: newYear,
        occasion: newOccasion,
        person: newPerson,
        date: newDate,
        month: newMonth,
        eventName: newEventName,
        updatedAt: new Date().toISOString(),
      });
    });
    setRenameTarget(null);
    triggerToast(t('"{name}" updated', { name: newName.trim() || doc.name }));
  };

  // Open the read-only HTML preview for a Library poem
  const handleOpenLibraryPreview = (doc: RecentDocument) => {
    setPreviewDoc(doc);
  };

  // Persist the current draft into the Library's "Saved" tab (upsert by name).
  // Validation (poem name / poet name / date) is handled by the Save to Library dialog itself
  // before calling this - status decides which Library tab the poem lands in: 'saved' for the
  // "Save" button, 'unsaved' (Drafts) for "Save as Draft".
  const saveCurrentDraftToLibrary = (status: 'saved' | 'unsaved' = 'saved') => {
    const name = (docName || '').trim() || 'Untitled';

    getDb().then(async (db) => {
      const existing = await db.poems.findOne({ selector: { status, name } }).exec();
      const now = new Date().toISOString();
      await db.poems.upsert({
        id: existing ? existing.id : `${status === 'saved' ? 'saved' : 'doc'}-${Date.now()}`,
        name,
        markup: code,
        year: yearText,
        poetName: poetNameText,
        occasion,
        person,
        date,
        month,
        eventName,
        lastSaved: now,
        status,
        updatedAt: now,
        userId: (existing?.userId) || syncUserId || undefined,
      });
      setShowSaveToLibraryDialog(false);
      triggerToast(status === 'saved' ? t('"{name}" saved to Library', { name }) : t('"{name}" saved to Drafts', { name }));
      // Stays lit until the app icon is actually pressed (handleOpenLibrary clears it back to
      // 'none', fading the glow away smoothly rather than cutting it off abruptly).
      setLibraryIconGlow('orange');
    }).catch(err => {
      console.error('Failed to save poem to Library:', err);
      triggerToast(t('Failed to save - see console for details'));
    });
  };

  // Export an arbitrary Library poem (not necessarily the one open in the editor) as DOCX
  const handleExportLibraryDocx = async (doc: RecentDocument) => {
    try {
      const parsed = parseMarkup(doc.markup, preferences.separatorStyle);
      const { pages: solvedPages } = await paginateDocument(parsed.documentItems, preferences);
      const { generateDocxBlob } = await import('./utils/docxGenerator');
      const blob = await generateDocxBlob(
        solvedPages,
        footerLeftText(doc.year || '', doc.month, preferences.showFooterMonth, preferences.footerMonthLanguage),
        doc.poetName || '',
        preferences.showPageNumber !== false,
        preferences.footerFontSize || 14
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.name.replace(/\s+/g, '_')}.docx`;
      a.click();
      URL.revokeObjectURL(url);
      triggerToast(t('"{name}" exported as Word document', { name: doc.name }));
    } catch (e) {
      alert(t('Failed to generate DOCX file. Ensure the poem is formatted correctly.'));
    }
  };

  // Print/PDF-export whichever poem is currently open in the Library preview screen
  const handleExportPreviewPdf = () => {
    if (!previewDoc) return;
    const originalTitle = document.title;
    document.title = previewDoc.name.replace(/\s+/g, '_');
    triggerSystemPrint(
      () => {},
      () => { document.title = originalTitle; }
    );
  };

  // PDF export triggered from the Library list's "more" menu, without the user
  // manually opening the preview first. Printing needs the poem actually
  // rendered on-screen, so this opens the preview and waits for its pagination
  // to finish before triggering print (see the pendingPdfExport effect below).
  const handleExportLibraryPdf = (doc: RecentDocument) => {
    setPreviewDoc(doc);
    setPendingPdfExport(true);
  };

  // Toast message trigger helper - queues messages so two toasts triggered close together
  // (e.g. an update confirmation and a backup reminder on the same reload) both get shown
  // in sequence instead of one silently overwriting the other.
  const showNextToast = () => {
    const next = toastQueueRef.current.shift();
    if (next === undefined) {
      toastShowingRef.current = false;
      return;
    }
    toastShowingRef.current = true;
    setToastMessage(next);
    setTimeout(() => {
      setToastMessage('');
      showNextToast();
    }, 3000);
  };

  const triggerToast = (msg: string) => {
    toastQueueRef.current.push(msg);
    if (!toastShowingRef.current) {
      showNextToast();
    }
  };

  // If the app just auto-applied a service worker update (see usePwa.ts), confirm it with a toast.
  useEffect(() => {
    if (sessionStorage.getItem('hussayni_just_updated')) {
      sessionStorage.removeItem('hussayni_just_updated');
      triggerToast(t('Updated to version {version}', { version: APP_VERSION }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Nudge the user to back up if it's overdue (or never done) and there's at least one saved
  // poem worth backing up. Once per session - re-checked next time the app is opened, not
  // repeated on every render. Skipped entirely if the reminder is turned off.
  useEffect(() => {
    if (savedPoems.length === 0) return;
    if (preferences.backupReminderEnabled === false) return;
    if (sessionStorage.getItem('hussayni_backup_reminder_shown')) return;

    const reminderDays = preferences.backupReminderDays ?? 5;
    const lastBackupAt = preferences.lastBackupAt;
    const overdue = !lastBackupAt ||
      (Date.now() - new Date(lastBackupAt).getTime()) >= reminderDays * 24 * 60 * 60 * 1000;

    if (overdue) {
      sessionStorage.setItem('hussayni_backup_reminder_shown', '1');
      triggerToast(t("You haven't backed up in a while - back up your Library from Settings."));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedPoems.length]);

  // Create a brand new file
  const handleNew = () => {
    setConfirmConfig({
      title: t("Create New Document?"),
      message: t("Your current unsaved work will be backed up to your history list.\nCreate a new file?"),
      onConfirm: () => {
        setDocName('Poem_Name');
        setCode('');
        setYearText('');
        setPoetNameText('');
        setOccasion(undefined);
        setPerson(undefined);
        setDate(undefined);
        setMonth(undefined);
        setEventName(undefined);
        if (textareaRef.current) {
          textareaRef.current.focus();
        }
        triggerToast(t("Created new document"));
      }
    });
  };

  // Open file handler (Import)
  const handleOpenClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string') {
        const cleanedName = file.name.replace(/\.txt$/i, '').replace(/^main_hussayni_/, '');
        setDocName(cleanedName || 'Imported Document');
        setCode(content);
        triggerToast(t("Imported successfully"));
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const getSanitizedDocName = () => docName.replace(/\s+/g, '_');

  // Export current markup source
  const handleSaveSource = () => {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const hasTimestamp = preferences.includeExportTimestamp === true;
    const baseName = getSanitizedDocName();
    a.download = hasTimestamp 
      ? `${baseName}_${getFormattedTimestamp()}.txt` 
      : `${baseName}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    triggerToast(t("Saved source file"));
  };

  // Open the browser print dialog for the current document, titled so "Save as PDF" suggests
  // the poem's name as the filename.
  const printCurrentDocument = () => {
    const originalTitle = document.title;
    const hasTimestamp = preferences.includeExportTimestamp === true;
    const baseName = getSanitizedDocName();
    document.title = hasTimestamp
      ? `${baseName}_${getFormattedTimestamp()}`
      : baseName;

    triggerSystemPrint(
      () => {},
      () => {
        document.title = originalTitle;
      }
    );
  };

  // Trigger browser vector printing (PDF Export)
  const handleLaunchPrint = () => {
    if (preferences.outputMode === 'H') {
      triggerToast(t("PDF Print is disabled in Header Mode (use PNG/JPG slide export)"));
      return;
    }
    setShowExportModal(false);
    const neverShow = localStorage.getItem('hussayni_never_show_print_toast') === 'true';

    if (neverShow) {
      printCurrentDocument();
    } else {
      setShowPrintToast(true);
    }
  };

  // Trigger browser-side DOCX compilation and download
  const handleLaunchDocx = async () => {
    if (pages.length === 0) return;
    setIsGeneratingDocx(true);
    try {
      // The Word generator (and its large `docx` dependency) is only loaded when first used.
      const { generateDocxBlob } = await import('./utils/docxGenerator');
      const blob = await generateDocxBlob(
        pages,
        leftFooterText,
        poetNameText,
        preferences.showPageNumber !== false,
        preferences.footerFontSize || 14
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const hasTimestamp = preferences.includeExportTimestamp === true;
      const baseName = getSanitizedDocName();
      a.download = hasTimestamp 
        ? `${baseName}_${getFormattedTimestamp()}.docx` 
        : `${baseName}.docx`;
      a.click();
      URL.revokeObjectURL(url);
      triggerToast(t("Word document (.docx) compiled successfully!"));
    } catch (e) {
      alert(t("Failed to generate DOCX file. Ensure all contents are formatted correctly."));
    } finally {
      setIsGeneratingDocx(false);
      setShowExportModal(false);
    }
  };

  // Clear all application cache and restore factory preferences
  const handleClearAllData = () => {
    if (window.confirm(t("CRITICAL WARNING: This will permanently wipe your document history, active editor buffer, and customized font ranges. Continue?"))) {
      localStorage.clear();
      getDb().then(async (db) => {
        const all = await db.poems.find().exec();
        await Promise.all(all.map(d => d.remove()));
      });
      setCode(DEFAULT_MARKUP);
      setDocName('Poem_Name');
      setYearText('');
      setDate(undefined);
      setMonth(undefined);
      setPoetNameText('');
      setPreferences(DEFAULT_PREFERENCES);
      setShowSettings(false);
      triggerToast(t("Application data reset successfully!"));
    }
  };

  // Mobile Bottom Toolbar Helpers
  const handleInsertTag = (prefix: string) => {
    if (!textareaRef.current) return;
    const textarea = textareaRef.current;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const val = textarea.value;
    
    const before = val.substring(0, start);
    const needsNewline = before.length > 0 && !before.endsWith('\n');
    // The mark goes on its own line and the caret moves to the next line, ready for its text
    // (the recommended "mark on its own line, text below" format).
    const inserted = (needsNewline ? '\n' : '') + prefix + '\n';
    
    // Check if the textarea is focused
    const isFocused = document.activeElement === textarea;
    if (!isFocused) {
      textarea.focus();
    }
    
    try {
      // Execute native insert command to preserve undo/redo history stack!
      const success = document.execCommand('insertText', false, inserted);
      if (!success) {
        throw new Error('execCommand returned false');
      }
    } catch (e) {
      // Fallback to manual insertion if execCommand is not supported
      const after = val.substring(end);
      const newCode = before + inserted + after;
      setCode(newCode);
      
      setTimeout(() => {
        const newPos = start + inserted.length;
        textarea.setSelectionRange(newPos, newPos);
      }, 10);
    }
  };

  // L button: inserts the letter L on its own line, like the H/B/F marks. It's turned into the
  // separator chosen in the footer settings when the page is built (see parser.ts), so changing
  // the style updates every L already in the poem.
  const handleInsertSeparator = () => {
    handleInsertTag('L');
  };

  const handleUndo = () => {
    if (textareaRef.current) {
      document.execCommand('undo');
    }
  };

  const handleRedo = () => {
    if (textareaRef.current) {
      document.execCommand('redo');
    }
  };

  // Same preference as the Settings "Colour-Coded Markup" checkbox (undefined counts as on).
  const toggleColorCoding = () => {
    setPreferences(p => ({ ...p, syntaxHighlight: p.syntaxHighlight === false }));
  };

  const handleClearText = () => {
    if (!code.trim()) return;
    setConfirmConfig({
      title: t("Clear Editor"),
      message: t("Are you sure you want to clear all text in the editor?"),
      onConfirm: () => {
        setCode('');
        triggerToast(t("Editor cleared successfully"));
      }
    });
  };

  // Export Application Settings file (.json)
  const handleExportPreferences = () => {
    const backupData = {
      preferences,
      draftPoems,
      savedPoems,
      deletedPoems,
      activeDocName: docName,
      activeDocMarkup: code,
      activeLeftFooter: yearText,
      activeRightFooter: poetNameText,
      // The open poem's Library details (date is the day digits, month is 1-12).
      activeMonth: month,
      activeDate: date,
      activeOccasion: occasion,
      activePerson: person,
      activeEventName: eventName,
      backupVersion: APP_VERSION,
      backupDate: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Hussayni_backup_${getFormattedTimestamp()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setPreferences(p => ({ ...p, lastBackupAt: new Date().toISOString() }));
    triggerToast(t("Settings & Library exported!"));
  };

  // Import Application Settings file (.json)
  const handleImportPreferencesClick = () => {
    settingsInputRef.current?.click();
  };

  // Upsert imported poems (draft/saved/deleted) into RxDB, matching each entry's status.
  const importPoemsIntoDb = async (
    draftPoems: RecentDocument[] | undefined,
    savedPoemsList: RecentDocument[] | undefined,
    deletedPoemsList: DeletedDocument[] | undefined
  ) => {
    const db = await getDb();
    const now = new Date().toISOString();
    const upserts: Promise<unknown>[] = [];
    (draftPoems || []).forEach(p => {
      upserts.push(db.poems.upsert({ ...p, status: 'unsaved', updatedAt: now, userId: syncUserId || undefined }));
    });
    (savedPoemsList || []).forEach(p => {
      upserts.push(db.poems.upsert({ ...p, status: 'saved', updatedAt: now, userId: syncUserId || undefined }));
    });
    (deletedPoemsList || []).forEach(p => {
      upserts.push(db.poems.upsert({ ...p, status: 'deleted', updatedAt: now, userId: syncUserId || undefined }));
    });
    await Promise.all(upserts);
  };

  const handleImportPreferencesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.preferences) {
          setPreferences(parsed.preferences);
        }
        importPoemsIntoDb(parsed.draftPoems, parsed.savedPoems, parsed.deletedPoems);
        if (parsed.activeDocMarkup) {
          setCode(parsed.activeDocMarkup);
        }
        if (parsed.activeDocName) {
          setDocName(parsed.activeDocName);
        }
        if (parsed.activeLeftFooter !== undefined) {
          setYearText(parsed.activeLeftFooter);
        }
        if (parsed.activeRightFooter !== undefined) {
          setPoetNameText(parsed.activeRightFooter);
        }
        setMonth(parsed.activeMonth);
        setDate(parsed.activeDate);
        setOccasion(parsed.activeOccasion);
        setPerson(parsed.activePerson);
        setEventName(parsed.activeEventName);
        triggerToast(t("Settings & Library imported successfully!"));
        setShowSettings(false);
      } catch (err) {
        alert(t("Invalid backup configuration file. Please ensure it is a valid Hussayni settings backup JSON."));
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Select a source line in the editor and scroll it into view - used by the compilation log
  // (click an error) and by the desktop preview (click a rendered line).
  const jumpToLine = (line: number) => {
    const textarea = textareaRef.current;
    if (!textarea || line < 1) return;
    if (isMobile) setActiveTab('editor');
    // Wait a frame so a just-switched mobile editor tab is visible before focusing it.
    requestAnimationFrame(() => {
      const { start, end } = getLineRange(textarea.value, line);
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(start, end);
      const paddingTop = parseFloat(getComputedStyle(textarea).paddingTop) || 0;
      textarea.scrollTop = Math.max(0, paddingTop + (line - 1) * EDITOR_LINE_HEIGHT - textarea.clientHeight / 3);
    });
  };

  const handleSourceClick = (click: SourceClick) => {
    jumpToLine(resolveSourceLine(code, click));
  };

  // Desktop keyboard shortcuts: Ctrl/Cmd+S saves to the Library, Ctrl/Cmd+P prints (PDF). A ref
  // keeps the single window listener reading the latest state without re-subscribing.
  const shortcutHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  shortcutHandlerRef.current = (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
    const key = e.key.toLowerCase();
    if (key !== 's' && key !== 'p') return;
    // Always suppress the browser's own Save Page / Print dialogs for these two shortcuts.
    e.preventDefault();

    if (key === 's') {
      if (showLibrary || previewDoc) return;
      setShowSaveToLibraryDialog(true);
      return;
    }

    if (previewDoc) {
      handleExportPreviewPdf();
    } else if (!showLibrary) {
      // Header mode has no PDF print - open the export options (PNG/JPG) instead.
      if (preferences.outputMode === 'H') {
        setShowExportModal(true);
      } else {
        handleLaunchPrint();
      }
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => shortcutHandlerRef.current(e);
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Once the app has settled, fetch the deferred screens/dialogs in the background so their
  // first open is instant.
  useEffect(() => {
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const timer = setTimeout(() => {
      if (idle) idle(preloadDeferredUi);
      else preloadDeferredUi();
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  // Lazily-loaded overlays are mounted the first time they open, then kept mounted.
  const settingsMounted = useOpenedOnce(showSettings);
  const exportMounted = useOpenedOnce(showExportModal);
  const aboutMounted = useOpenedOnce(showAbout);

  const themeClasses = THEMES[preferences.theme];

  return (
    <div 
      id="app-container" 
      className={`relative flex flex-col h-screen h-[100dvh] ${themeClasses.appBg} font-sans overflow-hidden transition-colors duration-200`}
      style={{ height: isMobile && vvHeight ? `${vvHeight}px` : undefined }}
    >
      
      {/* Dynamic Hidden File Inputs */}
      <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".txt" className="hidden" />
      <input type="file" ref={settingsInputRef} onChange={handleImportPreferencesChange} accept=".json" className="hidden" />

      <AppHeader
        themeClasses={themeClasses}
        showLibrary={showLibrary}
        isSplashTitle={isSplashTitle}
        docName={docName}
        setDocName={setDocName}
        isMobile={isMobile}
        showFileMenu={showFileMenu}
        setShowFileMenu={setShowFileMenu}
        handleNew={handleNew}
        handleOpenClick={handleOpenClick}
        setShowSaveToLibraryDialog={setShowSaveToLibraryDialog}
        saveStatus={saveStatus}
        pwa={pwa}
        setShowExportModal={setShowExportModal}
        setShowSettings={setShowSettings}
      />

      {/* MAIN WORKSPACE CONTENT */}
      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden relative min-h-0">
        
        {/* OPTION 4: FLOATING OVERLAY SWITCHER FOR MOBILE (Bottom Center) */}
        <AnimatePresence>
          {isMobile && !isPreviewPopupOpen && (
            <motion.div
              key="mobile-tab-switcher"
              initial={{ 
                opacity: 0, 
                y: 15, 
                x: '-50%', 
                scale: 0.9,
                bottom: isKeyboardActive 
                  ? '3.25rem' 
                  : 'calc(3.25rem + env(safe-area-inset-bottom))'
              }}
              animate={{ 
                opacity: 1, 
                y: 0, 
                x: '-50%', 
                scale: 1,
                bottom: isKeyboardActive 
                  ? '3.25rem' 
                  : 'calc(3.25rem + env(safe-area-inset-bottom))'
              }}
              exit={{ 
                opacity: 0, 
                y: 12, 
                scale: 0.92,
                transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } 
              }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="absolute left-1/2 z-[45] bg-slate-900 p-1 rounded-full border border-slate-700/80 flex items-center shadow-2xl select-none print:hidden"
            >
              <button
                type="button"
                onClick={() => setActiveTab('editor')}
                className="relative px-3 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer overflow-hidden"
              >
                {activeTab === 'editor' && (
                  <motion.div
                    layoutId="activeTabBg"
                    className="absolute inset-0 bg-emerald-500 z-0 rounded-full"
                    transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                  />
                )}
                <span className={`relative z-10 flex items-center gap-1.5 transition-colors duration-150 ${
                  activeTab === 'editor' ? 'text-slate-950 font-black' : 'text-slate-300 hover:text-white'
                }`}>
                  <FileText size={13} />
                  <span>{t('Editor')}</span>
                  {errors.filter(e => e.severity === 'error').length > 0 && (
                    <span className="bg-rose-500 text-white text-[8px] font-black px-1 rounded-full min-w-[14px] text-center">
                      {errors.filter(e => e.severity === 'error').length}
                    </span>
                  )}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className="relative px-3 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer overflow-hidden"
              >
                {activeTab === 'preview' && (
                  <motion.div
                    layoutId="activeTabBg"
                    className="absolute inset-0 bg-emerald-500 z-0 rounded-full"
                    transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                  />
                )}
                <span className={`relative z-10 flex items-center gap-1.5 transition-colors duration-150 ${
                  activeTab === 'preview' ? 'text-slate-950 font-black' : 'text-slate-300 hover:text-white'
                }`}>
                  <BookOpen size={13} />
                  <span>{t('Preview')}</span>
                </span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      
        {/* LEFT COMPARTMENT: MARKUP TEXT EDITOR */}
        <section 
          style={!isMobile ? { width: `${editorWidth}px` } : undefined}
          className={`flex-1 h-full w-full lg:flex-none flex-col border-r border-slate-200 ${themeClasses.editorBg} print:hidden lg:shrink-0 min-h-0 ${isMobile && activeTab !== 'editor' ? 'hidden' : 'flex'}`}
        >
          
          {/* DESKTOP EDITOR TOOLBAR (Desktop only) */}
          {!isMobile && (
            <DesktopEditorToolbar
              onInsertTag={handleInsertTag}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onClear={handleClearText}
              onInsertSeparator={handleInsertSeparator}
              separatorStyle={preferences.separatorStyle}
              colorCoding={preferences.syntaxHighlight !== false}
              onToggleColorCoding={toggleColorCoding}
            />
          )}

          {/* SCROLLABLE EDITOR (line numbers + optional colour-coded markup overlay) */}
          <MarkupEditor
            textareaRef={textareaRef}
            code={code}
            onChange={setCode}
            onFocusChange={setIsEditorFocused}
            preferences={preferences}
            themeClasses={themeClasses}
          />

          {/* BOTTOM ERROR & VALIDATION LOG DRAWER */}
          {preferences.showCompilationLog !== false && (
            <CompilationLog
              errors={errors}
              isCollapsed={isLogCollapsed}
              onToggleCollapsed={() => setIsLogCollapsed(!isLogCollapsed)}
              onHide={() => setPreferences(p => ({ ...p, showCompilationLog: false }))}
              onJumpToLine={jumpToLine}
              storageUsage={storageUsage}
              themeClasses={themeClasses}
            />
          )}
        </section>

        {/* DESKTOP RESIZER BAR BETWEEN EDITOR AND PREVIEW */}
        {!isMobile && (
          <div
            onMouseDown={handleMouseDownResizer}
            className={`hidden lg:flex w-2.5 hover:w-3 bg-slate-800/30 hover:bg-emerald-500/80 active:bg-emerald-500 cursor-col-resize shrink-0 transition-all duration-150 items-center justify-center group select-none z-30 border-r border-slate-700/50 ${
              isResizing ? 'bg-emerald-500 w-3' : ''
            }`}
            title={t("Drag to adjust editor width (Minimum: 450px)")}
          >
            <div className="w-0.5 h-10 bg-slate-500 group-hover:bg-white rounded-full transition-colors"></div>
          </div>
        )}

        {/* RIGHT COMPARTMENT: INTERACTIVE REAL-TIME PAGE TYPESETTER PREVIEW */}
        <section 
          id="preview-section"
          onClick={() => {
            if (isMobile && activePreviewPopup !== 'none') {
              setActivePreviewPopup('none');
            }
          }}
          className={`flex-1 ${themeClasses.workspaceBg} p-4 sm:p-6 pb-[100px] sm:pb-6 ${PREVIEW_SIDE_PADDING} flex-col items-center overflow-y-auto relative scroll-smooth print:p-0 print:bg-white print:overflow-visible print:absolute print:inset-0 print:w-full print:h-auto transition-colors duration-200 ${isMobile && activeTab !== 'preview' ? 'hidden' : 'flex'}`}
        >
          {/* RIGHT SIDE FLOATING BAR FOR PREVIEW SECTION (DESKTOP) */}
          <DesktopPreviewToolbar 
            preferences={preferences} 
            setPreferences={setPreferences} 
            onOpenExport={() => setShowExportModal(true)}
          />
          {/* LEFT SIDE FLOATING FOOTER BAR (DESKTOP, POEM MODE ONLY) */}
          {!isMobile && preferences.outputMode !== 'H' && (
            <DesktopFooterToolbar
              yearText={yearText}
              setYearText={setYearText}
              month={month}
              setMonth={setMonth}
              poetNameText={poetNameText}
              setPoetNameText={setPoetNameText}
              preferences={preferences}
              setPreferences={setPreferences}
              leftOffset={editorWidth + 34}
            />
          )}
          {/* Smooth switch between H (headers) and P (poem pages): the old view fades out, the new
              one fades and settles in. */}
          <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={preferences.outputMode === 'H' ? 'H' : 'P'}
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.985 }}
            transition={{ duration: 0.1, ease: 'easeOut' }}
            className="w-full flex-1 flex flex-col items-center print:contents"
          >
          {(() => {
            const activeZoom = preferences.outputMode === 'H'
              ? (preferences.zoomH !== undefined ? preferences.zoomH : preferences.zoom)
              : (preferences.zoomP !== undefined ? preferences.zoomP : preferences.zoom);
            return preferences.outputMode === 'H' ? (
              <HeaderOnlyRenderer 
                headers={extractedHeaders}
                fontSize={preferences.headerFontSize || 145}
                lineSpacing={preferences.headerLineSpacing || 1.2}
                zoom={activeZoom}
                theme={preferences.headerTheme || 'dark'}
                docName={docName}
              />
            ) : isPaginating && pages.length === 0 ? (
              <div className="m-auto text-center text-slate-400 flex flex-col items-center gap-3 select-none">
                <Loader2 size={32} className="animate-spin text-emerald-500" />
                <p className="text-xs">{t('Recalculating layout using real DOM vectors...')}</p>
              </div>
            ) : pages.length === 0 ? (
              <div className="m-auto text-center text-slate-400 max-w-sm flex flex-col items-center gap-3 select-none">
                <AlertCircle size={44} className="text-slate-300 stroke-1" />
                <p className="text-xs">{t('Enter valid Hussayni Arabic markup on the left editor panel to typeset live pages.')}</p>
              </div>
            ) : (
              <DocumentRenderer 
                pages={pages} 
                zoom={activeZoom} 
                showDebug={preferences.showDebug}
                yearText={leftFooterText}
                poetNameText={poetNameText}
                showPageNumber={preferences.showPageNumber !== false}
                footerFontSize={preferences.footerFontSize || 14}
                useArabicNumerals={preferences.useArabicNumerals}
                paragraphSpacing={preferences.paragraphSpacing}
                onSourceClick={!isMobile ? handleSourceClick : undefined}
                colorCoded={preferences.syntaxHighlight !== false}
              />
            );
          })()}
          </motion.div>
          </AnimatePresence>

          {/* Compiling spinner toast if paginating */}
          {isPaginating && (
            <div className="hidden sm:flex fixed top-16 right-6 z-40 bg-slate-900 text-white px-3 py-1.5 rounded-full shadow-lg items-center gap-2 text-[11px] font-medium border border-slate-700 select-none print:hidden">
              <Loader2 size={12} className="animate-spin text-emerald-400" />
              <span>{t('Compiling Layout...')}</span>
            </div>
          )}
        </section>
      </main>

      {/* SYSTEM TOAST ALERTS */}
      {toastMessage && (
        <div className="fixed bottom-[calc(6.25rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 sm:bottom-20 sm:left-6 sm:translate-x-0 z-[9999] bg-slate-900/95 text-white px-4 py-2.5 rounded-xl shadow-2xl border border-slate-700 text-xs font-semibold flex items-center gap-2 select-none animate-fade-in whitespace-nowrap">
          <CheckCircle size={14} className="text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* SETTINGS PANEL DRAWER (lazy-loaded on first open) */}
      {settingsMounted && (
        <Suspense fallback={null}>
          <SettingsDrawer
            showSettings={showSettings}
            setShowSettings={setShowSettings}
            setShowAbout={setShowAbout}
            themeClasses={themeClasses}
            preferences={preferences}
            setPreferences={setPreferences}
            storageUsage={storageUsage}
            handleExportPreferences={handleExportPreferences}
            handleImportPreferencesClick={handleImportPreferencesClick}
            handleClearAllData={handleClearAllData}
            syncStatus={syncStatus}
            syncActive={syncActive}
            lastSyncedAt={lastSyncedAt}
            syncUserEmail={syncUserEmail}
            syncErrorMsg={syncErrorMsg}
            handleSignInWithGoogle={handleSignInWithGoogle}
            handleSignOut={handleSignOut}
            errorLogEntries={errorLogEntries}
            triggerToast={triggerToast}
            pwa={pwa}
          />
        </Suspense>
      )}

      {/* EXPORT OPTIONS MODAL (lazy-loaded on first open) */}
      {exportMounted && (
        <Suspense fallback={null}>
          <ExportModal
            showExportModal={showExportModal}
            setShowExportModal={setShowExportModal}
            preferences={preferences}
            setPreferences={setPreferences}
            handleLaunchPrint={handleLaunchPrint}
            handleLaunchDocx={handleLaunchDocx}
            isGeneratingDocx={isGeneratingDocx}
            docName={docName}
            extractedHeaders={extractedHeaders}
            handleSaveSource={handleSaveSource}
          />
        </Suspense>
      )}

      {/* ABOUT DIALOG (lazy-loaded on first open) */}
      {aboutMounted && (
        <Suspense fallback={null}>
          <AboutDialog showAbout={showAbout} setShowAbout={setShowAbout} pwa={pwa} />
        </Suspense>
      )}

      {/* PDF PRINT INSTRUCTIONS */}
      <PrintSettingsDialog
        showPrintToast={showPrintToast}
        setShowPrintToast={setShowPrintToast}
        onContinue={printCurrentDocument}
      />

      {/* CONFIRMATION DIALOG */}
      <ConfirmDialog
        confirmConfig={confirmConfig}
        setConfirmConfig={setConfirmConfig}
        themeClasses={themeClasses}
      />

      {/* MOBILE BOTTOM EDITING TOOLBAR */}
      {isMobile && activeTab === 'editor' && (
        <MobileBottomToolbar
          onInsertTag={handleInsertTag}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onClear={handleClearText}
          onOpenMore={() => setShowMobileFooterSheet(true)}
          onInsertSeparator={handleInsertSeparator}
          separatorStyle={preferences.separatorStyle}
          colorCoding={preferences.syntaxHighlight !== false}
          onToggleColorCoding={toggleColorCoding}
          isKeyboardActive={isKeyboardActive}
          theme={preferences.theme}
        />
      )}

      {/* MOBILE BOTTOM PREVIEW TOOLBAR */}
      {isMobile && activeTab === 'preview' && (
        <MobilePreviewToolbar
          preferences={preferences}
          setPreferences={setPreferences}
          activePopup={activePreviewPopup}
          setActivePopup={setActivePreviewPopup}
        />
      )}

      {/* MOBILE FOOTER & SETTINGS BOTTOM SHEET DRAWER */}
      <MobileFooterSheet
        isOpen={showMobileFooterSheet}
        onClose={() => setShowMobileFooterSheet(false)}
        yearText={yearText}
        setYearText={setYearText}
        month={month}
        setMonth={setMonth}
        poetNameText={poetNameText}
        setPoetNameText={setPoetNameText}
        preferences={preferences}
        setPreferences={setPreferences}
      />

      {/* Shared persistent app icon - see AppIconButton.tsx for why this is one element instead
          of the two separate buttons the Editor header and LibraryScreen used to each render */}
      <AppIconButton
        showLibrary={showLibrary}
        onOpenLibrary={handleOpenLibrary}
        onCloseLibrary={() => setShowLibrary(false)}
        libraryIconGlow={libraryIconGlow}
      />

      {/* HUSSAYNI LIBRARY (local, offline archive of saved/unsaved poems) */}
      {/* The top bar inside LibraryScreen intentionally has no enter/exit
          animation of its own (renders/removes instantly with this wrapper);
          only its content area (tabs + list) animates - see LibraryScreen.tsx.
          onExitComplete restores the scrollbar only once that animation (and
          this whole screen's removal) has actually finished. */}
      <AnimatePresence onExitComplete={() => { document.body.style.overflow = ''; }}>
        {showLibrary && (
          <div key="library-screen">
            <Suspense fallback={null}>
            <LibraryScreen
              savedPoems={savedPoems}
              unsavedPoems={draftPoems}
              deletedPoems={deletedPoems}
              activeDocName={docName}
              onOpenPreview={handleOpenLibraryPreview}
              onOpenInEditor={handleOpenLibraryDocInEditor}
              onDelete={handleDeleteLibraryDoc}
              onExportDocx={handleExportLibraryDocx}
              onExportPdf={handleExportLibraryPdf}
              onRename={(doc, list) => setRenameTarget({ doc, list })}
              onRestore={handleRestoreDeletedDoc}
              onPermanentDelete={handlePermanentlyDeleteDoc}
            />
            </Suspense>
          </div>
        )}
      </AnimatePresence>

      {/* LIBRARY POEM READ-ONLY PREVIEW */}
      <AnimatePresence>
      {previewDoc && (
        <Suspense key="poem-preview" fallback={null}>
          <PoemPreviewScreen
            doc={previewDoc}
            pages={previewPages}
            preferences={preferences}
            onClose={() => setPreviewDoc(null)}
            onOpenInEditor={() => handleOpenLibraryDocInEditor(previewDoc)}
            onExportDocx={() => handleExportLibraryDocx(previewDoc)}
            onExportPdf={handleExportPreviewPdf}
          />
        </Suspense>
      )}
      </AnimatePresence>

      {/* SAVE TO LIBRARY CONFIRMATION DIALOG */}
      <AnimatePresence>
        {showSaveToLibraryDialog && (
          <Suspense key="save-to-library-dialog" fallback={null}>
          <SaveToLibraryDialog
            docName={docName}
            onChangeName={setDocName}
            poetName={poetNameText}
            onChangePoet={setPoetNameText}
            yearText={yearText}
            onChangeYear={setYearText}
            occasion={occasion}
            onChangeOccasion={setOccasion}
            person={person}
            onChangePerson={setPerson}
            date={date}
            onChangeDate={setDate}
            month={month}
            onChangeMonth={setMonth}
            eventName={eventName}
            onChangeEventName={setEventName}
            onClose={() => setShowSaveToLibraryDialog(false)}
            onSaveDraft={() => saveCurrentDraftToLibrary('unsaved')}
            onSaveComplete={() => saveCurrentDraftToLibrary('saved')}
          />
          </Suspense>
        )}
      </AnimatePresence>

      {/* RENAME / EDIT METADATA DIALOG (for Library poems, no need to open them in the editor) */}
      {renameTarget && (
        <Suspense fallback={null}>
          <RenamePoemDialog
            docName={renameTarget.doc.name}
            poetName={renameTarget.doc.poetName || ''}
            yearText={renameTarget.doc.year || ''}
            occasion={renameTarget.doc.occasion}
            person={renameTarget.doc.person}
            date={renameTarget.doc.date}
            month={renameTarget.doc.month}
            eventName={renameTarget.doc.eventName}
            onClose={() => setRenameTarget(null)}
            onSave={handleRenamePoem}
          />
        </Suspense>
      )}

    </div>
  );
}
