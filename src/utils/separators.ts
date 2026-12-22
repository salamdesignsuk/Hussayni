// Separator lines inserted by the editor toolbar's "L" button. The style is chosen in the
// footer settings (desktop footer bar / mobile footer sheet) and stored in preferences.
export type SeparatorStyle = 'underscore' | 'plus' | 'star';

export const SEPARATORS: Record<SeparatorStyle, string> = {
  underscore: '____________',
  plus: '++++++++',
  star: '********',
};

/** Short form for compact labels (toolbar buttons, switches). */
export const SEPARATOR_SHORT: Record<SeparatorStyle, string> = {
  underscore: '___',
  plus: '+++',
  star: '***',
};

export const SEPARATOR_STYLES: SeparatorStyle[] = ['underscore', 'plus', 'star'];

export const getSeparator = (style: SeparatorStyle | undefined): string =>
  SEPARATORS[style ?? 'underscore'] ?? SEPARATORS.underscore;

/** The marker typed in the editor: a line that is just "L" (any case, surrounding spaces ok). */
export const isSeparatorMarker = (line: string): boolean => line.trim().toUpperCase() === 'L';

/** Replaces every standalone "L" line in a block's text with the chosen separator. */
export const expandSeparatorMarkers = (text: string, style: SeparatorStyle | undefined): string => {
  if (!/^\s*L\s*$/im.test(text)) return text;
  const separator = getSeparator(style);
  return text
    .split('\n')
    .map(line => (isSeparatorMarker(line) ? separator : line))
    .join('\n');
};

const SEPARATOR_VALUES = new Set(Object.values(SEPARATORS));

/** True for a rendered separator line - drawn at normal weight like body text, even in H/F. */
export const isSeparatorLine = (line: string): boolean => SEPARATOR_VALUES.has(line.trim());
