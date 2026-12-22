import { lazy } from 'react';

// Screens and dialogs that aren't needed for the first paint. Each is split into its own chunk
// and fetched on first use (or by preloadDeferredUi once the app is idle), keeping the startup
// bundle small - which matters most on phones.
const loaders = {
  library: () => import('./components/LibraryScreen'),
  poemPreview: () => import('./components/PoemPreviewScreen'),
  saveDialog: () => import('./components/SaveToLibraryDialog'),
  renameDialog: () => import('./components/RenamePoemDialog'),
  settings: () => import('./components/SettingsDrawer'),
  exportModal: () => import('./components/ExportModal'),
  about: () => import('./components/AboutDialog'),
};

export const LibraryScreen = lazy(() => loaders.library().then(m => ({ default: m.LibraryScreen })));
export const PoemPreviewScreen = lazy(() => loaders.poemPreview().then(m => ({ default: m.PoemPreviewScreen })));
export const SaveToLibraryDialog = lazy(() => loaders.saveDialog().then(m => ({ default: m.SaveToLibraryDialog })));
export const RenamePoemDialog = lazy(() => loaders.renameDialog().then(m => ({ default: m.RenamePoemDialog })));
export const SettingsDrawer = lazy(() => loaders.settings().then(m => ({ default: m.SettingsDrawer })));
export const ExportModal = lazy(() => loaders.exportModal().then(m => ({ default: m.ExportModal })));
export const AboutDialog = lazy(() => loaders.about().then(m => ({ default: m.AboutDialog })));

// Warm every deferred chunk in the background so the first open of any of them is instant.
export const preloadDeferredUi = (): void => {
  Object.values(loaders).forEach(load => {
    load().catch(() => {
      // Offline before the chunk was cached - it will be retried on first real use.
    });
  });
};
