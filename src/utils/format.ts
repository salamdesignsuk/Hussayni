import { t, countLabel } from '../i18n';

// File-friendly timestamp, e.g. "2026-07-21_05-05" (used in export filenames).
export const getFormattedTimestamp = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}_${hours}-${minutes}`;
};

// Short relative-time label for "Last backup: ..." (e.g. "2 hours ago", "Just now").
export const formatRelativeTime = (iso: string | null | undefined): string => {
  if (!iso) return t('Never');
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return t('Just now');
  const ago = (text: string) => t('{time} ago', { time: text });
  if (minutes < 60) return ago(countLabel(minutes, 'minute'));
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return ago(countLabel(hours, 'hour'));
  const days = Math.floor(hours / 24);
  return ago(countLabel(days, 'day'));
};
