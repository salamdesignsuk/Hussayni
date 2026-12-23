// Types for Hussayni Document Model

export interface Token {
  type: 'H' | 'B' | 'F' | 'P';
  text: string;
  lineIndex: number;
}

export interface BodyFooterPair {
  id: string;
  body: string;
  bodyLineIndex: number;
  footer: string;
  footerLineIndex: number;
  activeHeader: string;
}

export interface ValidationError {
  line: number;
  message: string;
  severity: 'error' | 'warning' | 'info';
}

export interface ParsedPage {
  pageNumber: number;
  headerText: string;
  fontSize: number;
  lineBreakSize: number;
  pairs: BodyFooterPair[];
}

export type DocumentItem =
  | { type: 'pair'; data: BodyFooterPair }
  | { type: 'break'; lineIndex: number };

export interface UserPreferences {
  theme: 'slate' | 'warm' | 'dark' | 'classic';
  language?: 'en' | 'ar';
  minFontSize: number;
  maxFontSize: number;
  paragraphSpacing: number; // multiplier, 0.7x - 2.5x (like headerLineSpacing)
  showLineNumbers: boolean;
  editorFontSize: number;
  editorRtl: boolean;
  zoom: number;
  zoomH?: number;
  zoomP?: number;
  zoomAutoFit?: boolean; // keep the preview fitted to the pane's width (default) until zoomed by hand
  showDebug: boolean;
  showPageNumber: boolean;
  footerFontSize: number;
  includeExportTimestamp?: boolean;
  outputMode?: 'P' | 'H';
  headerFontSize?: number;
  headerLineSpacing?: number;
  headerTheme?: 'dark' | 'light';
  showCompilationLog?: boolean;
  useArabicNumerals?: boolean;
  lastBackupAt?: string | null;
  backupReminderDays?: number;
  backupReminderEnabled?: boolean;
  errorLogEnabled?: boolean;
  syntaxHighlight?: boolean; // colour-code H/B/F/P lines in the editor
  separatorStyle?: 'underscore' | 'plus' | 'star'; // line inserted by the toolbar's L button
  showFooterMonth?: boolean; // print the poem's Hijri month in the left footer (before the year, if shown)
  footerMonthLanguage?: 'ar' | 'en'; // footer month name in Arabic (رجب) or English (Rajab)
}

export interface RecentDocument {
  id: string;
  name: string;
  markup: string;
  lastSaved: string; // ISO string
  year?: string;       // year only (footer left position)
  poetName?: string;   // footer right position
  occasion?: 'birth' | 'martyrdom';
  person?: string;     // matches a PersonEntry.name from persons.ts
  date?: string;       // day digits only, e.g. "17" or "29/30"
  month?: number;      // Hijri month 1-12 (see HIJRI_MONTHS in hijriDate.ts)
  eventName?: string;  // a NAMED_EVENTS key from persons.ts (e.g. "arbaeen") - optional
}

// A poem moved to the Library's Recently Deleted bin. Kept for 30 days
// (see the purge effect in App.tsx) before being permanently removed.
export interface DeletedDocument extends RecentDocument {
  deletedAt: string; // ISO string
  sourceList: 'saved' | 'unsaved';
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'slate',
  language: 'en',
  minFontSize: 16,
  maxFontSize: 32,
  paragraphSpacing: 1.0,
  showLineNumbers: true,
  editorFontSize: 13,
  editorRtl: true,
  zoom: 75,
  zoomH: 75,
  zoomP: 75,
  showDebug: false,
  showPageNumber: true,
  footerFontSize: 14,
  includeExportTimestamp: false,
  outputMode: 'P',
  headerFontSize: 145,
  headerLineSpacing: 1.2,
  headerTheme: 'dark',
  showCompilationLog: true,
  useArabicNumerals: false,
  lastBackupAt: null,
  backupReminderDays: 5,
  backupReminderEnabled: true,
  errorLogEnabled: false,
  syntaxHighlight: true,
  separatorStyle: 'underscore',
  showFooterMonth: false,
  footerMonthLanguage: 'ar'
};

// Settings that stay on this device and are never synced to the account: zoom is fitted to the
// screen, line numbers default off on phones, and backups are files saved on this device.
const DEVICE_ONLY_PREFERENCES: (keyof UserPreferences)[] = ['zoom', 'zoomH', 'zoomP', 'zoomAutoFit', 'showLineNumbers', 'lastBackupAt'];

// Local time of the last change to the synced settings - compared with the account's copy to
// decide which side is newer (see the settings sync effects in App.tsx).
export const SETTINGS_UPDATED_AT_KEY = 'hussayni_settings_updated_at';

export function pickSyncedPreferences(prefs: Partial<UserPreferences>): Partial<UserPreferences> {
  const out: Partial<UserPreferences> = {};
  for (const key of Object.keys(prefs).sort() as (keyof UserPreferences)[]) {
    if (DEVICE_ONLY_PREFERENCES.includes(key) || prefs[key] === undefined) continue;
    (out as Record<string, unknown>)[key] = prefs[key];
  }
  return out;
}

// Stable (sorted-key) fingerprint of the synced settings, for change detection.
export function syncedPreferencesKey(prefs: Partial<UserPreferences>): string {
  return JSON.stringify(pickSyncedPreferences(prefs));
}
