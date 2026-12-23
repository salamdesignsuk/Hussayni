import { t } from '../i18n';
// Text colour of the H/B/F insert buttons on the (always dark) editor toolbars. Matches the
// tag colours of the colour-coded markup overlay (MarkupEditor's DARK_COLORS) when it's on, and
// plain white when it's off, so the buttons double as a key for the overlay.
export const tagButtonColor = (tag: 'H' | 'B' | 'F', colorCoding: boolean): string => {
  if (!colorCoding) return 'text-white';
  return { H: 'text-emerald-400', B: 'text-sky-400', F: 'text-amber-400' }[tag];
};

export const colorToggleTitle = (colorCoding: boolean) =>
  colorCoding ? t('Turn off colour-coded markup') : t('Turn on colour-coded markup');
