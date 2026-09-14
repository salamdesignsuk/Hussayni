export interface ErrorLogEntry {
  message: string;
  stack?: string;
  time: string;
}

const MAX_ENTRIES = 50;
let entries: ErrorLogEntry[] = [];
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach(l => l());
}

export function pushError(message: string, stack?: string) {
  entries = [{ message, stack, time: new Date().toISOString() }, ...entries].slice(0, MAX_ENTRIES);
  notify();
}

export function getErrors(): ErrorLogEntry[] {
  return entries;
}

export function clearErrors() {
  entries = [];
  notify();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let originalConsoleError: typeof console.error | null = null;
let capturing = false;

function handleWindowError(event: ErrorEvent) {
  pushError(event.message, event.error?.stack);
}

function handleUnhandledRejection(event: PromiseRejectionEvent) {
  const reason = event.reason;
  const message = reason instanceof Error ? reason.message : String(reason);
  const stack = reason instanceof Error ? reason.stack : undefined;
  pushError(`Unhandled rejection: ${message}`, stack);
}

export function startCapturing() {
  if (capturing) return;
  capturing = true;

  originalConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    originalConsoleError?.apply(console, args as []);
    const message = args.map(a => (a instanceof Error ? a.message : String(a))).join(' ');
    const stack = args.find((a): a is Error => a instanceof Error)?.stack;
    pushError(message, stack);
  };

  window.addEventListener('error', handleWindowError);
  window.addEventListener('unhandledrejection', handleUnhandledRejection);
}

export function stopCapturing() {
  if (!capturing) return;
  capturing = false;

  if (originalConsoleError) {
    console.error = originalConsoleError;
    originalConsoleError = null;
  }

  window.removeEventListener('error', handleWindowError);
  window.removeEventListener('unhandledrejection', handleUnhandledRejection);
}
