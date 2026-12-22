// Helpers that map between the markup source and what the preview renders - used to jump from a
// clicked line in the preview (or an error in the compilation log) to its line in the editor.

import { isSeparatorLine, isSeparatorMarker } from './separators';

export type MarkType = 'H' | 'B' | 'F' | 'P';

/** A click on a rendered preview line: which block kind it belongs to, and that block's tag line. */
export interface SourceClick {
  kind: 'H' | 'B' | 'F';
  /** 1-based line of the block's tag (B/F), or of the first body on the page (H - see renderer). */
  anchorLine: number;
  /** The rendered text of the clicked line. */
  text: string;
}

const MARK_WITH_TEXT = /^([HBF])\s*=\s*(.*)$/i;
const MARK_ALONE = /^(H|B|F)$/i;

/** The tag a source line starts, using the same rules as parser.ts, or null for a content line. */
export function getLineMark(line: string): { type: MarkType; inlineText: string | null } | null {
  const trimmed = line.trim();
  if (trimmed.toUpperCase() === 'P') return { type: 'P', inlineText: null };
  const withText = line.match(MARK_WITH_TEXT);
  if (withText) return { type: withText[1].toUpperCase() as MarkType, inlineText: withText[2] };
  if (MARK_ALONE.test(trimmed)) return { type: trimmed.toUpperCase() as MarkType, inlineText: null };
  return null;
}

/** Character offsets [start, end) of a 1-based line, end excluding its newline. */
export function getLineRange(text: string, line: number): { start: number; end: number } {
  let start = 0;
  for (let i = 1; i < line; i++) {
    const next = text.indexOf('\n', start);
    if (next === -1) break;
    start = next + 1;
  }
  const newline = text.indexOf('\n', start);
  return { start, end: newline === -1 ? text.length : newline };
}

/**
 * Resolves a clicked preview line to the exact source line: finds the block's tag line, then the
 * line inside that block whose text matches what was rendered. Falls back to the tag line.
 */
export function resolveSourceLine(code: string, click: SourceClick): number {
  const lines = code.split('\n');
  const total = lines.length;
  const clamp = (n: number) => Math.min(Math.max(n, 1), total);

  let tagLine = clamp(click.anchorLine);

  if (click.kind === 'H') {
    // Headers aren't tied to a line in the page model - find the nearest H block above the page's
    // first body, or the first H in the document if there is none above it.
    let found = 0;
    for (let n = click.anchorLine > 0 ? clamp(click.anchorLine) : total; n >= 1; n--) {
      if (getLineMark(lines[n - 1])?.type === 'H') { found = n; break; }
    }
    if (!found) {
      found = lines.findIndex(l => getLineMark(l)?.type === 'H') + 1;
    }
    if (!found) return tagLine;
    tagLine = found;
  }

  const target = click.text.trim();
  if (!target) return tagLine;

  const tag = getLineMark(lines[tagLine - 1]);
  if (tag?.inlineText != null && tag.inlineText.trim() === target) return tagLine;

  // A rendered separator line comes from an "L" line in the source.
  const clickedSeparator = isSeparatorLine(target);
  for (let n = tagLine + 1; n <= total; n++) {
    const line = lines[n - 1];
    if (getLineMark(line)) break; // reached the next block
    if (line.trim() === target || (clickedSeparator && isSeparatorMarker(line))) return n;
  }
  return tagLine;
}
