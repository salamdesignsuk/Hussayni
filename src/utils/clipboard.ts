// Copies text to the clipboard and reports whether it actually worked.
//
// navigator.clipboard only exists on secure origins (https, or localhost) - opening the dev
// server from a phone by its LAN address (http://192.168...) leaves it undefined - and the
// browser may also reject the write. In either case fall back to the legacy hidden-textarea
// + execCommand('copy') route, which still works on plain http and in older WebViews.
export async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to the legacy route
    }
  }
  return legacyCopy(text);
}

function legacyCopy(text: string): boolean {
  const active = document.activeElement as HTMLElement | null;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  // Off-screen but still selectable; 16px avoids iOS zooming in on the focus.
  Object.assign(textarea.style, {
    position: 'fixed',
    top: '0',
    left: '-9999px',
    opacity: '0',
    fontSize: '16px',
  });
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, text.length); // iOS Safari ignores select() alone
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(textarea);
  active?.focus?.();
  return ok;
}
