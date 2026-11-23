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
  date?: string;       // day + month text, e.g. "17th Rabi' al-Awwal"
  eventName?: string;  // e.g. "Ashura" - optional, most poems won't have one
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
  errorLogEnabled: true
};
