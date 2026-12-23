import React from 'react';
import { 
  Type, 
  AlignJustify, 
  MessageSquare, 
  Undo2, 
  Redo2, 
  Trash2, 
  MoreHorizontal,
  Palette
} from 'lucide-react';
import { tagButtonColor, colorToggleTitle } from './tagColors';
import { getSeparator, SeparatorStyle } from '../utils/separators';
import { t } from '../i18n';

interface MobileBottomToolbarProps {
  onInsertTag: (prefix: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onOpenMore: () => void;
  onInsertSeparator: () => void;
  separatorStyle?: SeparatorStyle;
  colorCoding: boolean;
  onToggleColorCoding: () => void;
  isKeyboardActive?: boolean;
  theme?: 'slate' | 'warm' | 'dark' | 'classic';
}

export const MobileBottomToolbar: React.FC<MobileBottomToolbarProps> = ({
  onInsertTag,
  onUndo,
  onRedo,
  onClear,
  onOpenMore,
  onInsertSeparator,
  separatorStyle,
  colorCoding,
  onToggleColorCoding,
  isKeyboardActive = false,
  theme = 'slate'
}) => {
  const lastTouchTime = React.useRef(0);

  const currentTheme = theme || 'slate';
  const themeClasses = {
    slate: {
      bg: 'bg-slate-950 border-slate-800 text-white',
      btnBg: 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800/80',
      activeAccent: 'text-emerald-400',
      divider: 'bg-slate-800',
    },
    warm: {
      bg: 'bg-[#3e2723] border-[#4e342e] text-[#fbe9e7]',
      btnBg: 'bg-[#2d1f18] border-[#4e342e] text-amber-200 hover:bg-[#1d140f]',
      activeAccent: 'text-amber-400',
      divider: 'bg-[#4e342e]',
    },
    dark: {
      bg: 'bg-[#030712] border-slate-900 text-white',
      btnBg: 'bg-[#0f172a] border-slate-800 text-slate-200 hover:bg-[#0f172a]/80',
      activeAccent: 'text-emerald-400',
      divider: 'bg-slate-900',
    },
    classic: {
      bg: 'bg-neutral-900 border-neutral-800 text-white',
      btnBg: 'bg-neutral-800 border-neutral-700 text-white hover:bg-neutral-700',
      activeAccent: 'text-white',
      divider: 'bg-neutral-800',
    }
  }[currentTheme];

  const handleInsert = (e: React.MouseEvent | React.TouchEvent, tag: string) => {
    if (e.type === 'touchstart') {
      lastTouchTime.current = Date.now();
    } else if (e.type === 'mousedown') {
      if (Date.now() - lastTouchTime.current < 800) {
        e.preventDefault();
        return;
      }
    }
    e.preventDefault();
    if (tag === 'L') onInsertSeparator();
    else onInsertTag(tag);
  };

  const handleUndo = (e: React.MouseEvent | React.TouchEvent) => {
    if (e.type === 'touchstart') {
      lastTouchTime.current = Date.now();
    } else if (e.type === 'mousedown') {
      if (Date.now() - lastTouchTime.current < 800) {
        e.preventDefault();
        return;
      }
    }
    e.preventDefault();
    onUndo();
  };

  const handleRedo = (e: React.MouseEvent | React.TouchEvent) => {
    if (e.type === 'touchstart') {
      lastTouchTime.current = Date.now();
    } else if (e.type === 'mousedown') {
      if (Date.now() - lastTouchTime.current < 800) {
        e.preventDefault();
        return;
      }
    }
    e.preventDefault();
    onRedo();
  };

  const handleToggleColorCoding = (e: React.MouseEvent | React.TouchEvent) => {
    if (e.type === 'touchstart') {
      lastTouchTime.current = Date.now();
    } else if (e.type === 'mousedown') {
      if (Date.now() - lastTouchTime.current < 800) {
        e.preventDefault();
        return;
      }
    }
    // preventDefault keeps focus (and the on-screen keyboard) in the editor, as the tag buttons do.
    e.preventDefault();
    onToggleColorCoding();
  };

  // The theme's button surface without its text colour, so the tag colours below always win.
  const btnSurface = themeClasses.btnBg.split(' ').filter(c => !c.startsWith('text-')).join(' ');

  return (
    <div 
      className={`${isKeyboardActive ? 'absolute' : 'fixed'} bottom-0 left-0 right-0 z-40 ${themeClasses.bg} border-t px-2.5 py-2 flex items-center justify-between shadow-2xl select-none print:hidden ${
        isKeyboardActive 
          ? 'pb-2' 
          : 'pb-[calc(0.5rem+env(safe-area-inset-bottom))]'
      }`}
    >
      
      {/* Editor Tags Quick Insertion (H, B, F) */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onMouseDown={(e) => handleInsert(e, 'H')}
          onTouchStart={(e) => handleInsert(e, 'H')}
          className={`w-8 h-8 ${btnSurface} active:scale-95 ${tagButtonColor('H', colorCoding)} rounded-xl text-xs font-black flex items-center justify-center transition-all cursor-pointer shadow-sm shrink-0`}
          title={t('Insert ({tag})', { tag: 'H' })}
        >
          H
        </button>
 
        <button
          type="button"
          onMouseDown={(e) => handleInsert(e, 'B')}
          onTouchStart={(e) => handleInsert(e, 'B')}
          className={`w-8 h-8 ${btnSurface} active:scale-95 ${tagButtonColor('B', colorCoding)} rounded-xl text-xs font-black flex items-center justify-center transition-all cursor-pointer shadow-sm shrink-0`}
          title={t('Insert ({tag})', { tag: 'B' })}
        >
          B
        </button>
 
        <button
          type="button"
          onMouseDown={(e) => handleInsert(e, 'F')}
          onTouchStart={(e) => handleInsert(e, 'F')}
          className={`w-8 h-8 ${btnSurface} active:scale-95 ${tagButtonColor('F', colorCoding)} rounded-xl text-xs font-black flex items-center justify-center transition-all cursor-pointer shadow-sm shrink-0`}
          title={t('Insert ({tag})', { tag: 'F' })}
        >
          F
        </button>

        {/* L: separator line, style chosen in the footer settings */}
        <button
          type="button"
          onMouseDown={(e) => handleInsert(e, 'L')}
          onTouchStart={(e) => handleInsert(e, 'L')}
          className={`w-8 h-8 ${btnSurface} active:scale-95 text-slate-300 rounded-xl text-xs font-black flex items-center justify-center transition-all cursor-pointer shadow-sm shrink-0`}
          title={t('Insert line ({line})', { line: getSeparator(separatorStyle) })}
        >
          L
        </button>

        <button
          type="button"
          onMouseDown={handleToggleColorCoding}
          onTouchStart={handleToggleColorCoding}
          aria-pressed={colorCoding}
          className={`w-8 h-8 flex items-center justify-center active:scale-95 rounded-xl border transition-all cursor-pointer shrink-0 ${
            colorCoding
              ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-400'
              : `${btnSurface} text-slate-400`
          }`}
          title={colorToggleTitle(colorCoding)}
        >
          <Palette size={16} />
        </button>
      </div>
 
      <div className={`h-5 w-px ${themeClasses.divider} mx-0.5`}></div>
 
      {/* Undo, Redo, Clear */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onMouseDown={handleUndo}
          onTouchStart={handleUndo}
          className={`w-8 h-8 flex items-center justify-center ${themeClasses.btnBg} active:scale-95 text-slate-300 rounded-xl transition-all cursor-pointer`}
          title={t('Undo')}
        >
          <Undo2 size={16} />
        </button>
 
        <button
          type="button"
          onMouseDown={handleRedo}
          onTouchStart={handleRedo}
          className={`w-8 h-8 flex items-center justify-center ${themeClasses.btnBg} active:scale-95 text-slate-300 rounded-xl transition-all cursor-pointer`}
          title={t('Redo')}
        >
          <Redo2 size={16} />
        </button>

        <button
          type="button"
          onClick={onClear}
          className={`w-8 h-8 flex items-center justify-center ${themeClasses.btnBg} hover:bg-rose-950 hover:text-rose-400 active:bg-rose-950 active:text-rose-400 active:scale-95 text-slate-400 rounded-xl transition-all cursor-pointer`}
          title={t('Clear Editor')}
        >
          <Trash2 size={16} />
        </button>
      </div>

      <div className={`h-5 w-px ${themeClasses.divider} mx-0.5`}></div>

      {/* More Button (Opens Footer & Settings Sheet - Icon Only) */}
      <button
        type="button"
        onClick={onOpenMore}
        className="w-8 h-8 flex items-center justify-center bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl transition-all cursor-pointer shadow-md active:scale-95 shrink-0"
        title={t('Footer Settings')}
      >
        <MoreHorizontal size={18} />
      </button>

    </div>
  );
};
