import React from 'react';
import {
  Undo2,
  Redo2,
  Trash2,
  Palette
} from 'lucide-react';
import { tagButtonColor, colorToggleTitle } from './tagColors';
import { getSeparator, SeparatorStyle } from '../utils/separators';
import { t } from '../i18n';

interface DesktopEditorToolbarProps {
  onInsertTag: (prefix: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onInsertSeparator: () => void;
  separatorStyle?: SeparatorStyle;
  colorCoding: boolean;
  onToggleColorCoding: () => void;
}

const tagBtn =
  'w-8 h-8 bg-slate-800 hover:bg-slate-700 active:scale-95 border border-slate-700/80 rounded-xl text-xs font-black flex items-center justify-center transition-all cursor-pointer shadow-sm shrink-0';

export const DesktopEditorToolbar: React.FC<DesktopEditorToolbarProps> = ({
  onInsertTag,
  onUndo,
  onRedo,
  onClear,
  onInsertSeparator,
  separatorStyle,
  colorCoding,
  onToggleColorCoding
}) => {
  return (
    <div
      className="hidden lg:flex w-[calc(100%+1px)] -mr-[1px] z-10 bg-slate-900 border-b border-slate-800 text-slate-100 px-4 py-2 items-center justify-between shadow-md select-none print:hidden shrink-0"
    >
      {/* Editor Tags Quick Insertion (H, B, F) + colour-coding toggle */}
      <div className="flex items-center gap-1.5">
        {(['H', 'B', 'F'] as const).map(tag => (
          <button
            key={tag}
            type="button"
            onClick={() => onInsertTag(tag)}
            className={`${tagBtn} ${tagButtonColor(tag, colorCoding)}`}
            title={t('Insert ({tag})', { tag })}
          >
            {tag}
          </button>
        ))}

        {/* L: separator line, style chosen in the footer settings */}
        <button
          type="button"
          onClick={onInsertSeparator}
          className={`${tagBtn} text-slate-300`}
          title={t('Insert line ({line})', { line: getSeparator(separatorStyle) })}
        >
          L
        </button>

        <button
          type="button"
          onClick={onToggleColorCoding}
          aria-pressed={colorCoding}
          className={`w-8 h-8 ml-1 flex items-center justify-center active:scale-95 rounded-xl border transition-all cursor-pointer shrink-0 ${
            colorCoding
              ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-400 hover:bg-emerald-500/25'
              : 'bg-slate-800/80 border-slate-700/60 text-slate-400 hover:bg-slate-700'
          }`}
          title={colorToggleTitle(colorCoding)}
        >
          <Palette size={15} />
        </button>
      </div>

      <div className="h-5 w-px bg-slate-800 mx-1"></div>

      {/* Undo, Redo, Clear */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onUndo}
          className="w-8 h-8 flex items-center justify-center bg-slate-800/80 hover:bg-slate-700 active:scale-95 text-slate-300 rounded-xl border border-slate-700/60 transition-all cursor-pointer"
          title={t('Undo')}
        >
          <Undo2 size={15} />
        </button>

        <button
          type="button"
          onClick={onRedo}
          className="w-8 h-8 flex items-center justify-center bg-slate-800/80 hover:bg-slate-700 active:scale-95 text-slate-300 rounded-xl border border-slate-700/60 transition-all cursor-pointer"
          title={t('Redo')}
        >
          <Redo2 size={15} />
        </button>

        <button
          type="button"
          onClick={onClear}
          className="w-8 h-8 flex items-center justify-center bg-slate-800/80 hover:bg-rose-950 hover:text-rose-400 active:scale-95 text-slate-400 rounded-xl border border-slate-700/60 transition-all cursor-pointer"
          title={t('Clear Editor')}
        >
          <Trash2 size={15} />
        </button>
      </div>

    </div>
  );
};
