import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, 
  Minus,
  FolderOpen, 
  Save, 
  Printer, 
  AlertCircle, 
  CheckCircle, 
  Info, 
  ZoomIn, 
  ZoomOut,
  ExternalLink,
  Loader2,
  Settings as SettingsIcon,
  Trash2,
  Download,
  Upload,
  Wifi,
  WifiOff,
  Check,
  FileText,
  HelpCircle,
  Copy,
  ChevronDown,
  Calendar,
  BookOpen,
  MoreVertical,
  Sun,
  Image,
  X,
  UploadCloud,
  CheckCircle2,
  Globe
} from 'lucide-react';
import { parseMarkup } from './utils/parser';
import { paginateDocument } from './utils/paginator';
import { DocumentRenderer, HeaderOnlyRenderer } from './utils/renderer';
import { triggerSystemPrint } from './utils/pdfExport';
import { generateDocxBlob } from './utils/docxGenerator';
import { exportAllHeaderImages } from './utils/imageExporter';
import { usePwa } from './utils/usePwa';
import { getDb, poemToRecentDocument, poemToDeletedDocument, PoemDoc } from './utils/db';
import {
  startCapturing as startCapturingErrors,
  stopCapturing as stopCapturingErrors,
  getErrors as getErrorLogEntries,
  clearErrors as clearErrorLog,
  subscribe as subscribeErrorLog,
  ErrorLogEntry
} from './utils/errorLog';
import {
  isAppwriteConfigured,
  getCurrentUser,
  signInWithGoogle,
  signOut as signOutAppwrite,
  connectSync,
  hardDeleteRemotePoem,
} from './utils/appwriteSync';
import {
  ParsedPage,
  ValidationError,
  UserPreferences,
  DEFAULT_PREFERENCES,
  RecentDocument,
  DeletedDocument
} from './utils/documentModel';
import { MobileFooterSheet } from './components/MobileFooterSheet';
import { MobileBottomToolbar } from './components/MobileBottomToolbar';
import { MobilePreviewToolbar, ActivePopup } from './components/MobilePreviewToolbar';
import { DesktopPreviewToolbar } from './components/DesktopPreviewToolbar';
import { DesktopEditorToolbar } from './components/DesktopEditorToolbar';
import { LibraryScreen } from './components/LibraryScreen';
import { AppIconButton } from './components/AppIconButton';
import { PoemPreviewScreen } from './components/PoemPreviewScreen';
import { SaveToLibraryDialog } from './components/SaveToLibraryDialog';
import { RenamePoemDialog } from './components/RenamePoemDialog';

// Injected globals from Vite define, with safe development fallbacks
const APP_VERSION = '2.0.0';
const BUILD_DATE = typeof __BUILD_DATE__ !== 'undefined' ? __BUILD_DATE__ : '2026-07-16';
const COMMIT_HASH = typeof __COMMIT_HASH__ !== 'undefined' ? __COMMIT_HASH__ : 'f0e2d1c';
const BUILD_ENV = typeof __BUILD_ENV__ !== 'undefined' ? __BUILD_ENV__ : 'development';

const DEFAULT_MARKUP = `H = بسم الله الرحمن الرحيم
B = الحمد لله رب العالمين، الرحمن الرحيم، ملك يوم الدين، إياك نعبد وإياك نستعين، اهدنا الصراط المستقيم، صراط الذين أنعمت عليهم غير المغضوب عليهم ولا الضالين.
F = سورة الفاتحة

P

H = بسم الله الرحمن الرحيم
B = قل هو الله أحد، الله الصمد، لم يلد ولم يولد، ولم يكن له كفوا أحد.
F = سورة الإخلاص

B = قل أعوذ برب الفلق، من شر ما خلق، ومن شر غاسق إذا وقب، ومن شر النفاثات في العقد، ومن شر حاسد إذا حسد.
F = سورة الفلق`;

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
  const [date, setDate] = useState<string | undefined>(undefined);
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
    getCurrentUser().then(async (user) => {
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
    });
  }, []);

  const handleSignInWithGoogle = () => {
    signInWithGoogle();
  };

  const handleSignOut = async () => {
    await signOutAppwrite();
    setSyncUserEmail(null);
    setSyncUserId(null);
    setSyncStatus('idle');
    setLastSyncedAt(null);
    setSyncActive(false);
    triggerToast('Signed out');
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
  const [showHowToUse, setShowHowToUse] = useState<boolean>(false);
  const [showErrorLog, setShowErrorLog] = useState<boolean>(false);
  const [errorLogEntries, setErrorLogEntries] = useState<ErrorLogEntry[]>(() => getErrorLogEntries());
  const [showFileMenu, setShowFileMenu] = useState<boolean>(false);
  const [isLogCollapsed, setIsLogCollapsed] = useState<boolean>(() => {
    return typeof window !== 'undefined' && window.innerWidth < 1024;
  });
  const [confirmConfig, setConfirmConfig] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);
  const [showPrintToast, setShowPrintToast] = useState<boolean>(false);
  const [neverShowAgain, setNeverShowAgain] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string>('');
  const toastQueueRef = useRef<string[]>([]);
  const toastShowingRef = useRef<boolean>(false);
  const [isGeneratingDocx, setIsGeneratingDocx] = useState<boolean>(false);

  // Storage KB estimation
  const [storageUsage, setStorageUsage] = useState<number>(0);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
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

  // Sync scroll between line numbers column and textarea
  const handleScroll = () => {
    if (textareaRef.current && lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  // Cursor positional updates
  const [cursorInfo, setCursorInfo] = useState({ line: 1, col: 1 });
  const handleCursorMove = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    const selectionStart = target.selectionStart;
    const textBeforeCursor = target.value.substring(0, selectionStart);
    const linesArr = textBeforeCursor.split('\n');
    const line = linesArr.length;
    const col = linesArr[linesArr.length - 1].length + 1;
    setCursorInfo({ line, col });
  };

  // Extract headers for Header-Only output mode
  const extractedHeaders = React.useMemo(() => {
    const parsed = parseMarkup(code);
    const list = parsed.tokens
      .filter(t => t.type === 'H')
      .map(t => t.text.trim())
      .filter(Boolean);
    return list.length > 0 ? list : (docName ? [docName] : []);
  }, [code, docName]);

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
      
      const parsed = parseMarkup(code);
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
  }, [code, preferences.minFontSize, preferences.maxFontSize, preferences.paragraphSpacing]);

  // Paginate whichever Library poem is currently open in the read-only preview
  useEffect(() => {
    if (!previewDoc) {
      setPreviewPages([]);
      return;
    }
    let active = true;

    (async () => {
      const parsed = parseMarkup(previewDoc.markup);
      const { pages: solvedPages } = await paginateDocument(parsed.documentItems, preferences);
      if (active) setPreviewPages(solvedPages);
    })();

    return () => {
      active = false;
    };
  }, [previewDoc, preferences.minFontSize, preferences.maxFontSize, preferences.paragraphSpacing]);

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
  }, [code, docName, yearText, poetNameText]);

  // Persist preferences to Local Storage
  useEffect(() => {
    localStorage.setItem('hussayni_preferences', JSON.stringify(preferences));
    updateStorageUsage();
  }, [preferences]);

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
    if (preferences.errorLogEnabled !== false) {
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
      title: "Open in Editor?",
      message: `Your current unsaved work will be saved to Drafts.\nOpen "${doc.name}" in the editor?`,
      onConfirm: () => {
        setDocName(doc.name);
        setCode(doc.markup);
        setYearText(doc.year || '');
        setPoetNameText(doc.poetName || '');
        setShowLibrary(false);
        setPreviewDoc(null);
        triggerToast(`Opened "${doc.name}" successfully`);
      }
    });
  };

  // Move a poem from either the Saved or Unsaved Library list into the
  // Recently Deleted bin (confirmed first - deletion is never immediate).
  const handleDeleteLibraryDoc = (doc: RecentDocument, list: 'saved' | 'unsaved') => {
    setConfirmConfig({
      title: "Delete poem?",
      message: `Deleted poems are cleared every 30 days.\nMove "${doc.name}" to Recently Deleted?`,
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
        triggerToast(`"${doc.name}" moved to Recently Deleted`);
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
    triggerToast(`"${doc.name}" restored`);
  };

  // Permanently remove a poem from the Recently Deleted bin (confirmed - irreversible)
  const handlePermanentlyDeleteDoc = (doc: DeletedDocument) => {
    setConfirmConfig({
      title: "Delete forever?",
      message: `This cannot be undone.\nPermanently delete "${doc.name}"?`,
      onConfirm: () => {
        getDb().then(async (db) => {
          const rxDoc = await db.poems.findOne(doc.id).exec();
          await rxDoc?.remove();
        });
        hardDeleteRemotePoem(doc.id);
        triggerToast(`"${doc.name}" permanently deleted`);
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
        eventName: newEventName,
        updatedAt: new Date().toISOString(),
      });
    });
    setRenameTarget(null);
    triggerToast(`"${newName.trim() || doc.name}" updated`);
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
        eventName,
        lastSaved: now,
        status,
        updatedAt: now,
        userId: (existing?.userId) || syncUserId || undefined,
      });
      setShowSaveToLibraryDialog(false);
      triggerToast(status === 'saved' ? `"${name}" saved to Library` : `"${name}" saved to Drafts`);
      // Stays lit until the app icon is actually pressed (handleOpenLibrary clears it back to
      // 'none', fading the glow away smoothly rather than cutting it off abruptly).
      setLibraryIconGlow('orange');
    }).catch(err => {
      console.error('Failed to save poem to Library:', err);
      triggerToast('Failed to save - see console for details');
    });
  };

  // Export an arbitrary Library poem (not necessarily the one open in the editor) as DOCX
  const handleExportLibraryDocx = async (doc: RecentDocument) => {
    try {
      const parsed = parseMarkup(doc.markup);
      const { pages: solvedPages } = await paginateDocument(parsed.documentItems, preferences);
      const blob = await generateDocxBlob(
        solvedPages,
        doc.year || '',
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
      triggerToast(`"${doc.name}" exported as Word document`);
    } catch (e) {
      alert('Failed to generate DOCX file. Ensure the poem is formatted correctly.');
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
      triggerToast(`Updated to version ${APP_VERSION}`);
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
      triggerToast("You haven't backed up in a while - back up your Library from Settings.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedPoems.length]);

  // Create a brand new file
  const handleNew = () => {
    setConfirmConfig({
      title: "Create New Document?",
      message: "Your current unsaved work will be backed up to your history list.\nCreate a new file?",
      onConfirm: () => {
        setDocName('Poem_Name');
        setCode('');
        setYearText('');
        setPoetNameText('');
        if (textareaRef.current) {
          textareaRef.current.focus();
        }
        triggerToast("Created new document");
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
        triggerToast("Imported successfully");
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Helper to format file-friendly timestamp
  const getFormattedTimestamp = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}_${hours}-${minutes}`;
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
    triggerToast("Saved source file");
  };

  // Trigger browser vector printing (PDF Export)
  const handleLaunchPrint = () => {
    if (preferences.outputMode === 'H') {
      triggerToast("PDF Print is disabled in Header Mode (use PNG/JPG slide export)");
      return;
    }
    setShowExportModal(false);
    const neverShow = localStorage.getItem('hussayni_never_show_print_toast') === 'true';

    if (neverShow) {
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
    } else {
      setShowPrintToast(true);
    }
  };

  // Trigger browser-side DOCX compilation and download
  const handleLaunchDocx = async () => {
    if (pages.length === 0) return;
    setIsGeneratingDocx(true);
    try {
      const blob = await generateDocxBlob(
        pages,
        yearText,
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
      triggerToast("Word document (.docx) compiled successfully!");
    } catch (e) {
      alert("Failed to generate DOCX file. Ensure all contents are formatted correctly.");
    } finally {
      setIsGeneratingDocx(false);
      setShowExportModal(false);
    }
  };

  // Clear all application cache and restore factory preferences
  const handleClearAllData = () => {
    if (window.confirm("CRITICAL WARNING: This will permanently wipe your document history, active editor buffer, and customized font ranges. Continue?")) {
      localStorage.clear();
      getDb().then(async (db) => {
        const all = await db.poems.find().exec();
        await Promise.all(all.map(d => d.remove()));
      });
      setCode(DEFAULT_MARKUP);
      setDocName('Poem_Name');
      setYearText('');
      setPoetNameText('');
      setPreferences(DEFAULT_PREFERENCES);
      setShowSettings(false);
      triggerToast("Application data reset successfully!");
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
    const inserted = (needsNewline ? '\n' : '') + prefix;
    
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

  const handleClearText = () => {
    if (!code.trim()) return;
    setConfirmConfig({
      title: "Clear Editor",
      message: "Are you sure you want to clear all text in the editor?",
      onConfirm: () => {
        setCode('');
        triggerToast("Editor cleared successfully");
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
    triggerToast("Settings & Library exported!");
  };

  // Short relative-time label for "Last backup: ..." (e.g. "2 hours ago", "Just now").
  const formatRelativeTime = (iso: string | null | undefined): string => {
    if (!iso) return 'Never';
    const diffMs = Date.now() - new Date(iso).getTime();
    const minutes = Math.floor(diffMs / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
    const days = Math.floor(hours / 24);
    return `${days} day${days === 1 ? '' : 's'} ago`;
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
        triggerToast("Settings & Library imported successfully!");
        setShowSettings(false);
      } catch (err) {
        alert("Invalid backup configuration file. Please ensure it is a valid Hussayni settings backup JSON.");
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Dynamic Theme Definitions
  const themeClasses = {
    slate: {
      appBg: 'bg-[#0f172a]', // background for shell
      workspaceBg: 'bg-[#f1f5f9]', // background behind paper
      editorBg: 'bg-white',
      editorText: 'text-slate-800',
      editorHeader: 'bg-slate-100 border-slate-200 text-slate-700',
      activeTab: 'bg-white text-slate-900 border-slate-200 border-b-transparent',
      inactiveTab: 'bg-slate-50 text-slate-500 hover:bg-slate-100 border-transparent',
      headerBg: 'bg-slate-950 text-white',
      accentColor: 'text-emerald-500',
      accentBg: 'bg-emerald-500',
      accentHover: 'hover:bg-emerald-600',
      gutterBg: 'bg-slate-50 border-slate-200 text-slate-400',
      cardBg: 'bg-white text-slate-900 border-slate-200',
      docNameText: 'text-[#0f172a]',
      docNamePlaceholder: 'placeholder:text-[#0f172a]/50',
      docSuffixText: 'text-emerald-600',
      footerInputsBg: 'bg-slate-100/90 border-slate-200',
      footerInputBox: 'bg-white border-slate-200 text-slate-800 placeholder:text-slate-300 focus:border-emerald-500 focus:ring-emerald-500',
      footerLabelText: 'text-slate-500',
      validationHeaderBg: 'bg-slate-200/60 border-slate-200 text-slate-600',
      validationBodyBg: 'bg-slate-50/85 border-slate-200',
      validationSuccessText: 'text-emerald-600',
      validationErrorBg: 'bg-rose-100 text-rose-800',
      validationWarningBg: 'bg-amber-100 text-amber-800',
      autosaveText: 'text-slate-400 border-slate-200/40',
    },
    warm: {
      appBg: 'bg-[#2d1f18]',
      workspaceBg: 'bg-[#f4efe8]',
      editorBg: 'bg-[#fcfaf7]',
      editorText: 'text-amber-950',
      editorHeader: 'bg-[#eae3d5] border-[#d8cfbe] text-amber-900',
      activeTab: 'bg-[#fcfaf7] text-amber-950 border-[#d8cfbe] border-b-transparent',
      inactiveTab: 'bg-[#eae3d5]/50 text-amber-700 hover:bg-[#eae3d5] border-transparent',
      headerBg: 'bg-[#3e2723] text-[#fbe9e7]',
      accentColor: 'text-amber-500',
      accentBg: 'bg-amber-600',
      accentHover: 'hover:bg-amber-700',
      gutterBg: 'bg-[#f4eee1] border-[#e0d5c1] text-amber-600/60',
      cardBg: 'bg-[#fcfaf7] text-amber-950 border-[#e4dcce]',
      docNameText: 'text-amber-950',
      docNamePlaceholder: 'placeholder:text-amber-950/50',
      docSuffixText: 'text-emerald-700',
      footerInputsBg: 'bg-[#eae3d5]/70 border-[#d8cfbe]',
      footerInputBox: 'bg-[#fcfaf7] border-[#d8cfbe] text-amber-950 placeholder:text-amber-200/80 focus:border-amber-600 focus:ring-amber-600',
      footerLabelText: 'text-amber-800',
      validationHeaderBg: 'bg-[#eae3d5] border-[#d8cfbe] text-amber-900',
      validationBodyBg: 'bg-[#f4efe8]/90 border-[#d8cfbe]',
      validationSuccessText: 'text-amber-700',
      validationErrorBg: 'bg-[#fbe9e7] text-rose-800',
      validationWarningBg: 'bg-[#fff3e0] text-amber-800',
      autosaveText: 'text-amber-700/60 border-[#d8cfbe]/40',
    },
    dark: {
      appBg: 'bg-[#020617]',
      workspaceBg: 'bg-[#0f172a]',
      editorBg: 'bg-[#1e293b]',
      editorText: 'text-slate-100',
      editorHeader: 'bg-[#334155] border-[#475569] text-slate-200',
      activeTab: 'bg-[#1e293b] text-white border-[#475569] border-b-transparent',
      inactiveTab: 'bg-[#1e293b]/50 text-slate-400 hover:bg-[#334155]/60 border-transparent',
      headerBg: 'bg-[#030712] text-white',
      accentColor: 'text-emerald-400',
      accentBg: 'bg-emerald-600',
      accentHover: 'hover:bg-emerald-500',
      gutterBg: 'bg-[#0f172a] border-[#334155] text-slate-500',
      cardBg: 'bg-[#1e293b] text-slate-100 border-[#334155]',
      docNameText: 'text-slate-100',
      docNamePlaceholder: 'placeholder:text-slate-400',
      docSuffixText: 'text-emerald-400',
      footerInputsBg: 'bg-[#0f172a] border-[#334155]',
      footerInputBox: 'bg-[#1e293b] border-[#334155] text-slate-200 placeholder:text-slate-500 focus:border-emerald-500 focus:ring-emerald-500',
      footerLabelText: 'text-slate-400',
      validationHeaderBg: 'bg-[#0f172a] border-[#334155] text-slate-300',
      validationBodyBg: 'bg-[#1e293b] border-[#334155]',
      validationSuccessText: 'text-emerald-400',
      validationErrorBg: 'bg-rose-950/50 text-rose-300 border border-rose-500/30',
      validationWarningBg: 'bg-amber-950/50 text-amber-300 border border-amber-500/30',
      autosaveText: 'text-slate-300 border-[#334155]',
    },
    classic: {
      appBg: 'bg-[#000000]',
      workspaceBg: 'bg-[#e5e5e5]',
      editorBg: 'bg-white',
      editorText: 'text-black',
      editorHeader: 'bg-neutral-100 border-neutral-300 text-neutral-800',
      activeTab: 'bg-white text-black border-neutral-300 border-b-transparent',
      inactiveTab: 'bg-neutral-50 text-neutral-500 hover:bg-neutral-100 border-transparent',
      headerBg: 'bg-neutral-900 text-white',
      accentColor: 'text-white',
      accentBg: 'bg-neutral-800',
      accentHover: 'hover:bg-black',
      gutterBg: 'bg-neutral-50 border-neutral-200 text-neutral-400',
      cardBg: 'bg-white text-black border-neutral-300',
      docNameText: 'text-black',
      docNamePlaceholder: 'placeholder:text-neutral-400',
      docSuffixText: 'text-emerald-600',
      footerInputsBg: 'bg-neutral-100 border-neutral-200',
      footerInputBox: 'bg-white border-neutral-300 text-black placeholder:text-neutral-300 focus:border-black focus:ring-black',
      footerLabelText: 'text-neutral-500',
      validationHeaderBg: 'bg-neutral-100 border-neutral-200 text-neutral-800',
      validationBodyBg: 'bg-white border-neutral-300',
      validationSuccessText: 'text-neutral-800 font-bold',
      validationErrorBg: 'bg-neutral-100 text-black border border-black',
      validationWarningBg: 'bg-neutral-100 text-black border border-black',
      autosaveText: 'text-neutral-500 border-neutral-200',
    }
  }[preferences.theme];

  // Determine dominant page font size
  const mainFontSize = pages.length > 0 ? pages[0].fontSize : preferences.maxFontSize;

  // Line count for the left-side gutter
  const linesCount = Math.max(1, code.split('\n').length);
  const lineNumbers = Array.from({ length: linesCount }, (_, i) => i + 1);

  return (
    <div 
      id="app-container" 
      className={`relative flex flex-col h-screen h-[100dvh] ${themeClasses.appBg} font-sans overflow-hidden transition-colors duration-200`}
      style={{ height: isMobile && vvHeight ? `${vvHeight}px` : undefined }}
    >
      
      {/* Dynamic Hidden File Inputs */}
      <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".txt" className="hidden" />
      <input type="file" ref={settingsInputRef} onChange={handleImportPreferencesChange} accept=".json" className="hidden" />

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
                title="Click to rename document"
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
                title="File Actions"
              >
                <MoreVertical size={14} className="text-slate-400" />
                <span className="hidden min-[400px]:inline">File</span>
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
                      <span>New</span>
                    </button>
                    <button
                      onClick={() => {
                        handleOpenClick();
                        setShowFileMenu(false);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-white/10 rounded-lg text-xs font-semibold transition-all duration-150 flex items-center gap-2 cursor-pointer text-slate-200"
                    >
                      <FolderOpen size={14} className="text-blue-400" />
                      <span>Open</span>
                    </button>
                    <button
                      onClick={() => {
                        setShowSaveToLibraryDialog(true);
                        setShowFileMenu(false);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-white/10 rounded-lg text-xs font-semibold transition-all duration-150 flex items-center gap-2 cursor-pointer text-slate-200"
                    >
                      <Save size={14} className="text-amber-400" />
                      <span>Save</span>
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
                title="Create a fresh workbook canvas"
              >
                <Plus size={14} className="text-emerald-400" />
                <span className="hidden sm:inline">New</span>
              </button>

              <button
                onClick={handleOpenClick}
                className="px-2 py-1.5 sm:px-3 sm:py-1.5 hover:bg-white/10 rounded text-xs font-semibold transition-all duration-150 flex items-center gap-1.5 text-slate-200 cursor-pointer"
                title="Upload custom text file with Hussayni tags"
              >
                <FolderOpen size={14} className="text-blue-400" />
                <span className="hidden sm:inline">Open</span>
              </button>

              <button
                onClick={() => setShowSaveToLibraryDialog(true)}
                className="px-2 py-1.5 sm:px-3 sm:py-1.5 hover:bg-white/10 rounded text-xs font-semibold transition-all duration-150 flex items-center gap-1.5 text-slate-200 cursor-pointer"
                title="Save this poem to the Hussayni Library (requires poem name, poet name, and date)"
              >
                <Save size={14} className="text-amber-400" />
                <span className="hidden sm:inline">Save</span>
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
                  <span>Saving…</span>
                </span>
              )}
              {saveStatus === 'saved' && (
                <span className="text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 size={10} />
                  <span>Saved</span>
                </span>
              )}
              {saveStatus === 'unsaved' && (
                <span className="text-slate-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                  <span>Unsaved</span>
                </span>
              )}
            </div>

            {/* Connection badge */}
            {pwa.isOffline ? (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 shrink-0">
                <WifiOff size={10} />
                <span>Offline</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                <Wifi size={10} />
                <span>Connected</span>
              </span>
            )}

            {/* Offline PWA Ready check */}
            {pwa.offlineReady && (
              <span className="text-[10px] text-slate-400 font-medium hidden lg:inline shrink-0">
                (Cached)
              </span>
            )}
          </div>

          <div className="h-4 w-px bg-slate-700 mx-0.5 sm:mx-1 hidden md:block"></div>

          {/* PERSISTENT EXPORT ACTION BUTTON */}
          <button 
            onClick={() => setShowExportModal(true)}
            className="bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 p-1.5 min-[400px]:px-2.5 min-[400px]:py-1.5 sm:px-3.5 sm:py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1 sm:gap-1.5 shadow-md cursor-pointer shrink-0"
            title="Export compiled document to PDF or DOCX"
          >
            <Download size={14} className="shrink-0" />
            <span className="font-black hidden min-[400px]:inline">Export</span>
          </button>

          {/* SETTINGS GEAR ICON */}
          <button
            onClick={() => setShowSettings(true)}
            className="p-1.5 hover:bg-white/10 rounded-lg text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Configure layouts, bounds, and interface preferences"
          >
            <SettingsIcon size={17} />
          </button>
        </motion.div>
      </header>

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
                  <span>Editor</span>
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
                  <span>Preview</span>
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
              onOpenMore={() => setShowMobileFooterSheet(true)}
            />
          )}
          
          {/* SCROLLABLE EDITOR CONTAINER */}
          <div className={`flex-1 flex relative overflow-hidden bg-transparent min-h-0 ${preferences.editorRtl ? 'flex-row-reverse' : 'flex-row'}`}>
            {/* Gutter Line Numbers Column */}
            {preferences.showLineNumbers && (
              <div 
                ref={lineNumbersRef}
                className={`w-8 pt-2.5 sm:pt-4 pb-28 sm:pb-8 select-none overflow-hidden font-mono leading-[21px] text-[11px] shrink-0 ${themeClasses.gutterBg} ${
                  preferences.editorRtl 
                    ? 'text-left pl-1.5 border-l' 
                    : 'text-right pr-1.5 border-r'
                }`}
              >
                {lineNumbers.map((num) => (
                  <div key={num} className="h-[21px]">{num}</div>
                ))}
              </div>
            )}

            {/* Standard Markup Text Area */}
            <textarea
              id="editor-textarea"
              ref={textareaRef}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onFocus={() => setIsEditorFocused(true)}
              onBlur={() => setIsEditorFocused(false)}
              onScroll={handleScroll}
              onKeyUp={handleCursorMove}
              onSelect={handleCursorMove}
              onClick={handleCursorMove}
              spellCheck={false}
              dir={preferences.editorRtl ? "rtl" : "ltr"}
              wrap="off"
              className={`flex-1 p-3.5 pt-2.5 sm:p-4 pb-28 sm:pb-8 bg-transparent resize-none overflow-auto outline-none border-none focus:ring-0 font-mono leading-[21px] whitespace-pre min-w-0 ${themeClasses.editorText}`}
              style={{ fontSize: `${preferences.editorFontSize}px` }}
              placeholder={`H\nالمستهل\nB\nالفقرة\nF\nالرباط`}
            />
          </div>

          {/* BOTTOM ERROR & VALIDATION LOG DRAWER */}
          {preferences.showCompilationLog !== false && (
            <div className={`${isLogCollapsed ? 'h-9' : 'h-44'} border-t flex flex-col shrink-0 ${themeClasses.validationBodyBg} transition-all duration-150 overflow-hidden`}>
              <div 
                onClick={() => setIsLogCollapsed(!isLogCollapsed)}
                className={`px-4 py-2 text-[9px] font-bold uppercase tracking-wider flex items-center justify-between select-none ${themeClasses.validationHeaderBg} cursor-pointer hover:bg-black/5 dark:hover:bg-white/5`}
              >
                <div className="flex items-center gap-1.5">
                  <ChevronDown size={11} className={`transition-transform duration-150 text-slate-400 ${isLogCollapsed ? '' : 'rotate-180'}`} />
                  <span>Hussayni Compilation Log</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    errors.filter(e => e.severity === 'error').length > 0 
                      ? themeClasses.validationErrorBg 
                      : `${themeClasses.validationSuccessText} bg-emerald-100/10`
                  }`}>
                    {errors.filter(e => e.severity === 'error').length} Errors
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreferences(p => ({ ...p, showCompilationLog: false }));
                    }}
                    className="text-slate-400 hover:text-slate-200 p-0.5 rounded cursor-pointer"
                    title="Hide Log Panel"
                  >
                    <X size={12} />
                  </button>
                </div>
              </div>
              
              {!isLogCollapsed && (
                <div className="flex-grow p-3.5 overflow-y-auto font-sans">
                  {errors.length === 0 ? (
                    <div className={`flex items-center gap-2 text-xs py-1 ${themeClasses.validationSuccessText}`}>
                      <CheckCircle size={13} />
                      <span>Valid markup syntax! Live layout is successfully typeset.</span>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {errors.map((err, idx) => (
                        <div 
                          key={idx} 
                          className={`flex items-start gap-2 text-xs ${
                            err.severity === 'error' ? 'text-rose-400' : 'text-amber-400'
                          }`}
                        >
                          <AlertCircle size={13} className="shrink-0 mt-0.5" />
                          <span className={`px-1.5 rounded text-[9px] font-bold shrink-0 ${
                            err.severity === 'error' ? themeClasses.validationErrorBg : themeClasses.validationWarningBg
                          }`}>
                            Line {err.line}
                          </span>
                          <span className="font-medium truncate">{err.message}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* AUTOSAVE FEEDBACK LINE */}
                  <div className={`flex items-center gap-1 text-[10px] mt-3 pt-2 border-t select-none ${themeClasses.autosaveText}`}>
                    <Info size={11} />
                    <span>Autosave active. Cached locally: {storageUsage} KB.</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* DESKTOP RESIZER BAR BETWEEN EDITOR AND PREVIEW */}
        {!isMobile && (
          <div
            onMouseDown={handleMouseDownResizer}
            className={`hidden lg:flex w-2.5 hover:w-3 bg-slate-800/30 hover:bg-emerald-500/80 active:bg-emerald-500 cursor-col-resize shrink-0 transition-all duration-150 items-center justify-center group select-none z-30 border-r border-slate-700/50 ${
              isResizing ? 'bg-emerald-500 w-3' : ''
            }`}
            title="Drag to adjust editor width (Minimum: 450px)"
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
          className={`flex-1 ${themeClasses.workspaceBg} p-4 sm:p-6 pb-20 sm:pb-6 flex-col items-center overflow-y-auto relative scroll-smooth print:p-0 print:bg-white print:overflow-visible print:absolute print:inset-0 print:w-full print:h-auto transition-colors duration-200 ${isMobile && activeTab !== 'preview' ? 'hidden' : 'flex'}`}
        >
          {/* RIGHT SIDE FLOATING BAR FOR PREVIEW SECTION (DESKTOP) */}
          <DesktopPreviewToolbar 
            preferences={preferences} 
            setPreferences={setPreferences} 
            onOpenExport={() => setShowExportModal(true)} 
          />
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
                <p className="text-xs">Recalculating layout using real DOM vectors...</p>
              </div>
            ) : pages.length === 0 ? (
              <div className="m-auto text-center text-slate-400 max-w-sm flex flex-col items-center gap-3 select-none">
                <AlertCircle size={44} className="text-slate-300 stroke-1" />
                <p className="text-xs">Enter valid Hussayni Arabic markup on the left editor panel to typeset live pages.</p>
              </div>
            ) : (
              <DocumentRenderer 
                pages={pages} 
                zoom={activeZoom} 
                showDebug={preferences.showDebug}
                yearText={yearText}
                poetNameText={poetNameText}
                showPageNumber={preferences.showPageNumber !== false}
                footerFontSize={preferences.footerFontSize || 14}
                useArabicNumerals={preferences.useArabicNumerals}
                paragraphSpacing={preferences.paragraphSpacing}
              />
            );
          })()}

          {/* Compiling spinner toast if paginating */}
          {isPaginating && (
            <div className="hidden sm:flex fixed top-16 right-6 z-40 bg-slate-900 text-white px-3 py-1.5 rounded-full shadow-lg items-center gap-2 text-[11px] font-medium border border-slate-700 select-none print:hidden">
              <Loader2 size={12} className="animate-spin text-emerald-400" />
              <span>Compiling Layout...</span>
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
                          onClick={() => {
                            const text = errorLogEntries.map(e => `${e.time}\n${e.message}${e.stack ? '\n' + e.stack : ''}`).join('\n\n');
                            navigator.clipboard?.writeText(text);
                            triggerToast('Error log copied');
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
                  <h3 className="text-base font-extrabold tracking-tight">Export</h3>
                </div>
              </div>
              <button 
                onClick={() => setShowExportModal(false)}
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
                    <h4 className="text-xs font-bold text-slate-800">File name date &amp; time stamp</h4>
                    <p className="text-[10px] text-slate-500">e.g., filename_2026-07-21_05-05.docx</p>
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
                    <h4 className="font-extrabold text-sm text-slate-900">PDF Document</h4>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Please set correct print settings
                    </p>
                    <button
                      onClick={handleLaunchPrint}
                      className="mt-3 bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Printer size={12} />
                      <span>PDF Print</span>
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
                    <h4 className="font-extrabold text-sm text-slate-900">Microsoft Word Document</h4>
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
                        {isGeneratingDocx ? "Compiling XML..." : (docName ? (docName.toLowerCase().endsWith('.docx') ? docName : `${docName}.docx`) : 'document.docx')}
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
                    <h4 className="font-extrabold text-sm text-slate-900">Header Only</h4>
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
                  <h4 className="font-extrabold text-sm text-slate-900">Source Markup</h4>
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
                className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors cursor-pointer text-base font-medium p-1"
              >
                ✕
              </button>
              
              {/* Scalable logo representation */}
              <div className="w-14 h-14 rounded-2xl bg-emerald-500 flex items-center justify-center text-3xl font-extrabold text-white shadow-xl">
                H
              </div>
              <h3 className="text-lg font-extrabold tracking-tight mt-2">Hussayni</h3>
              <p className="text-xs text-emerald-400 font-semibold uppercase tracking-wider">HTML-First typesetting compiler</p>
            </div>

            {/* App Meta Info */}
            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-500 leading-relaxed text-center font-medium">
                A 100% browser-based paginator and formatting typesetter designed for classical Arabic document structures. No external layout models or background databases are required.
              </p>

              <div className="border-t border-b border-slate-100 py-3.5 space-y-2 text-[11px] text-slate-500">
                <div className="flex justify-between">
                  <span>Active Release Version:</span>
                  <span className="font-extrabold text-slate-800">v{APP_VERSION}</span>
                </div>
                <div className="flex justify-between">
                  <span>Production Build Date:</span>
                  <span className="font-extrabold text-slate-800">{BUILD_DATE}</span>
                </div>
                <div className="flex justify-between">
                  <span>Git commit:</span>
                  <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-700 font-extrabold">{COMMIT_HASH}</span>
                </div>
                <div className="flex justify-between">
                  <span>Host Target Sandbox:</span>
                  <span className="font-extrabold text-slate-800 uppercase">{BUILD_ENV}</span>
                </div>
                <div className="flex justify-between">
                  <span>Local connection:</span>
                  <span className="font-bold text-slate-700">
                    {pwa.isOffline ? '🔴 Offline Cache Mode' : '🟢 Secure Network Active'}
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
                  <span>Open GitHub Repository</span>
                  <ExternalLink size={11} />
                </a>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>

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
              <h3 className="text-base font-extrabold text-slate-900">Print settings</h3>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Before printing, please verify the following settings in your browser's dialog:
              </p>
              <ul className="text-left text-[11px] text-slate-600 mt-3 space-y-1 bg-slate-50 p-3.5 rounded-xl border border-slate-100 list-disc pl-4 font-semibold">
                <li>Printer <span className="text-rose-600 font-bold">Destination</span>: <span className="bg-rose-50 px-1.5 py-0.5 rounded text-rose-800 text-[10px]">Save as PDF</span></li>
                <li>Paper dimensions: <span className="font-bold">A4</span></li>
                <li>Margins: <span className="font-bold">None</span></li>
                <li>Enable <span className="font-bold text-slate-800">Background graphics</span></li>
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
                <span>Never show this again</span>
              </label>

              <div className="flex gap-2.5 w-full">
                <button
                  onClick={() => setShowPrintToast(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold py-2 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    if (neverShowAgain) {
                      localStorage.setItem('hussayni_never_show_print_toast', 'true');
                    }
                    setShowPrintToast(false);
                    
                    // Trigger native printing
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
                  }}
                  className="flex-1 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold py-2 rounded-lg transition-colors cursor-pointer shadow-sm"
                >
                  Continue
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>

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
                Cancel
              </button>
              <button
                onClick={() => {
                  confirmConfig.onConfirm();
                  setConfirmConfig(null);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold text-white transition-all cursor-pointer ${themeClasses.accentBg} ${themeClasses.accentHover}`}
              >
                Confirm
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>

      {/* MOBILE BOTTOM EDITING TOOLBAR */}
      {isMobile && activeTab === 'editor' && (
        <MobileBottomToolbar
          onInsertTag={handleInsertTag}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onClear={handleClearText}
          onOpenMore={() => setShowMobileFooterSheet(true)}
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
          </div>
        )}
      </AnimatePresence>

      {/* LIBRARY POEM READ-ONLY PREVIEW */}
      {previewDoc && (
        <PoemPreviewScreen
          doc={previewDoc}
          pages={previewPages}
          preferences={preferences}
          onClose={() => setPreviewDoc(null)}
          onOpenInEditor={() => handleOpenLibraryDocInEditor(previewDoc)}
          onExportDocx={() => handleExportLibraryDocx(previewDoc)}
          onExportPdf={handleExportPreviewPdf}
        />
      )}

      {/* SAVE TO LIBRARY CONFIRMATION DIALOG */}
      <AnimatePresence>
        {showSaveToLibraryDialog && (
          <SaveToLibraryDialog
            key="save-to-library-dialog"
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
            eventName={eventName}
            onChangeEventName={setEventName}
            onClose={() => setShowSaveToLibraryDialog(false)}
            onSaveDraft={() => saveCurrentDraftToLibrary('unsaved')}
            onSaveComplete={() => saveCurrentDraftToLibrary('saved')}
          />
        )}
      </AnimatePresence>

      {/* RENAME / EDIT METADATA DIALOG (for Library poems, no need to open them in the editor) */}
      {renameTarget && (
        <RenamePoemDialog
          docName={renameTarget.doc.name}
          poetName={renameTarget.doc.poetName || ''}
          yearText={renameTarget.doc.year || ''}
          occasion={renameTarget.doc.occasion}
          person={renameTarget.doc.person}
          date={renameTarget.doc.date}
          eventName={renameTarget.doc.eventName}
          onClose={() => setRenameTarget(null)}
          onSave={handleRenamePoem}
        />
      )}

    </div>
  );
}
