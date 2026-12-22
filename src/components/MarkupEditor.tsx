import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { UserPreferences } from '../utils/documentModel';
import { ThemeClasses } from '../utils/themes';
import { getLineMark, MarkType } from '../utils/sourceLines';

/** Fixed editor line height in px - the gutter, overlay and jump-to-line math all rely on it. */
export const EDITOR_LINE_HEIGHT = 21;

interface MarkupEditorProps {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  code: string;
  onChange: (value: string) => void;
  onFocusChange: (focused: boolean) => void;
  preferences: UserPreferences;
  themeClasses: ThemeClasses;
}

// Colours match the editor toolbar's H/B/F buttons. Every line of a block takes that block's
// colour - the tag line (H / B / F on its own line) and each text line under it - so header,
// body and footer text are told apart at a glance. Tag and text share exactly the same colour.
// Colour only - never weight or size - so the overlay stays glyph-for-glyph aligned with the
// textarea on top of it.
type LineKind = `${MarkType}-tag` | 'H-text' | 'B-text' | 'F-text' | 'stray' | 'blank';

const LIGHT_COLORS: Record<LineKind, string> = {
  'H-tag': 'text-emerald-600',
  'H-text': 'text-emerald-600',
  'B-tag': 'text-sky-600',
  'B-text': 'text-sky-600',
  'F-tag': 'text-amber-600',
  'F-text': 'text-amber-600',
  'P-tag': 'text-rose-500',
  stray: 'text-rose-600',
  blank: '',
};

const DARK_COLORS: Record<LineKind, string> = {
  'H-tag': 'text-emerald-400',
  'H-text': 'text-emerald-400',
  'B-tag': 'text-sky-400',
  'B-text': 'text-sky-400',
  'F-tag': 'text-amber-400',
  'F-text': 'text-amber-400',
  'P-tag': 'text-rose-400',
  stray: 'text-rose-400',
  blank: '',
};

/** Classifies each source line the same way parser.ts reads it. */
function classifyLines(lines: string[]): LineKind[] {
  let block: 'H' | 'B' | 'F' | null = null;
  return lines.map(line => {
    const mark = getLineMark(line);
    if (mark) {
      block = mark.type === 'P' ? null : mark.type;
      return `${mark.type}-tag` as LineKind;
    }
    if (line.trim() === '') return 'blank';
    if (!block) return 'stray'; // text outside any block - the parser reports this as an error
    return `${block}-text` as LineKind;
  });
}

// Shared box metrics: the overlay must match the textarea exactly for the colours to line up.
const BOX_METRICS = 'p-3.5 pt-2.5 sm:p-4 pb-28 sm:pb-8 font-mono leading-[21px] whitespace-pre';

export const MarkupEditor: React.FC<MarkupEditorProps> = ({
  textareaRef,
  code,
  onChange,
  onFocusChange,
  preferences,
  themeClasses
}) => {
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLPreElement>(null);

  const highlight = preferences.syntaxHighlight !== false;
  const isDark = preferences.theme === 'dark';
  const rtl = preferences.editorRtl;

  const lines = useMemo(() => code.split('\n'), [code]);
  const kinds = useMemo(() => (highlight ? classifyLines(lines) : []), [lines, highlight]);
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  // Selection highlight follows the colour coding: tinted with the colour of the block the
  // selection starts in (also when a preview click / log entry selects a line), neutral grey
  // when colour coding is off or outside a block.
  const [selectionLine, setSelectionLine] = useState(0);
  const updateSelectionLine = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const line = textarea.value.slice(0, textarea.selectionStart).split('\n').length - 1;
    setSelectionLine(prev => (prev === line ? prev : line));
  };
  // React's onSelect misses some programmatic selections, so also follow the native events
  // (selectionchange fires on the textarea in newer browsers, on the document in others).
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const onDocSelectionChange = () => {
      if (document.activeElement === textarea) updateSelectionLine();
    };
    textarea.addEventListener('select', updateSelectionLine);
    textarea.addEventListener('selectionchange', updateSelectionLine);
    document.addEventListener('selectionchange', onDocSelectionChange);
    return () => {
      textarea.removeEventListener('select', updateSelectionLine);
      textarea.removeEventListener('selectionchange', updateSelectionLine);
      document.removeEventListener('selectionchange', onDocSelectionChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const selectionBlock = highlight ? kinds[selectionLine]?.charAt(0) : undefined;
  const selectionClass =
    selectionBlock === 'H' ? 'selection:bg-emerald-400/30'
    : selectionBlock === 'B' ? 'selection:bg-sky-400/30'
    : selectionBlock === 'F' ? 'selection:bg-amber-400/35'
    : 'selection:bg-slate-400/30';

  // Keep the gutter and the colour overlay scrolled in step with the textarea. The overlay is
  // moved with a transform rather than its own scroll position, so it can never be clamped
  // short of the textarea (which loses a little width to its scrollbar).
  const syncScroll = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    if (lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = textarea.scrollTop;
    }
    if (overlayRef.current) {
      overlayRef.current.style.transform = `translate(${-textarea.scrollLeft}px, ${-textarea.scrollTop}px)`;
    }
  };

  // Re-sync after edits and setting changes (typing can scroll the textarea without the overlay
  // having been rendered yet for the new text).
  useLayoutEffect(syncScroll, [code, highlight, rtl, preferences.editorFontSize, preferences.showLineNumbers]);

  return (
    <div className={`flex-1 flex relative overflow-hidden bg-transparent min-h-0 ${rtl ? 'flex-row-reverse' : 'flex-row'}`}>
      {/* Gutter Line Numbers Column */}
      {preferences.showLineNumbers && (
        <div
          ref={lineNumbersRef}
          className={`w-8 pt-2.5 sm:pt-4 pb-28 sm:pb-8 select-none overflow-hidden font-mono leading-[21px] text-[11px] shrink-0 ${themeClasses.gutterBg} ${
            rtl ? 'text-left pl-1.5 border-l' : 'text-right pr-1.5 border-r'
          }`}
        >
          {lines.map((_, i) => (
            <div key={i} className="h-[21px]">{i + 1}</div>
          ))}
        </div>
      )}

      {/* Both layers take their size from --editor-font-size via the .editor-font rule in
          index.css. An inline font-size would lose to the global !important form-control rule
          on the textarea only, leaving the overlay and the caret at different sizes. */}
      <div
        className="flex-1 relative min-w-0"
        style={{ '--editor-font-size': `${preferences.editorFontSize}px` } as React.CSSProperties}
      >
        {/* Colour-coded copy of the markup, drawn underneath the (transparent-text) textarea */}
        {highlight && (
          <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none select-none">
            <pre
              ref={overlayRef}
              dir={rtl ? 'rtl' : 'ltr'}
              className={`editor-font m-0 bg-transparent will-change-transform ${BOX_METRICS} ${themeClasses.editorText}`}
            >
              {lines.map((line, i) => (
                <React.Fragment key={i}>
                  <span className={colors[kinds[i]]}>{line}</span>
                  {i < lines.length - 1 ? '\n' : null}
                </React.Fragment>
              ))}
            </pre>
          </div>
        )}

        {/* Standard Markup Text Area */}
        <textarea
          id="editor-textarea"
          ref={textareaRef}
          value={code}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => onFocusChange(true)}
          onBlur={() => onFocusChange(false)}
          onScroll={syncScroll}
          onSelect={updateSelectionLine}
          spellCheck={false}
          dir={rtl ? 'rtl' : 'ltr'}
          wrap="off"
          className={`editor-font absolute inset-0 w-full h-full ${BOX_METRICS} bg-transparent resize-none overflow-auto outline-none border-none focus:ring-0 ${selectionClass} ${
            highlight
              ? `text-transparent placeholder:text-slate-400 ${isDark ? 'caret-slate-100' : 'caret-slate-900'}`
              : themeClasses.editorText
          }`}
          placeholder={`H\nالمستهل\nB\nالفقرة\nF\nالرباط`}
        />
      </div>
    </div>
  );
};
