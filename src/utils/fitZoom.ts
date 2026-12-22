// Zoom that makes the editor preview's pages exactly fill the preview pane's width.
// Used by the zoom controls: pressing the zoom value auto-fits.

export const MIN_ZOOM = 20;
export const MAX_ZOOM = 150;

// HeaderOnlyRenderer draws each 1920px slide at 0.42 x zoom.
const HEADER_SLIDE_WIDTH = 1920 * 0.42;

export const clampZoom = (zoom: number): number => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.floor(zoom)));

/** Fit-to-width zoom (%) for the editor's preview pane, or null if it isn't on screen. */
export const getPreviewFitZoom = (headerMode: boolean): number | null => {
  const section = document.getElementById('preview-section');
  if (!section || section.clientWidth === 0) return null;
  const style = getComputedStyle(section);
  const available = section.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  // offsetWidth ignores the zoom's CSS transform, so this is the page's natural width.
  const natural = headerMode
    ? HEADER_SLIDE_WIDTH
    : (section.querySelector('#print-container .page') as HTMLElement | null)?.offsetWidth;
  if (!natural || available <= 0) return null;
  return clampZoom((available / natural) * 100);
};
