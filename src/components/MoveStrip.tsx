import React, { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import type { MoveRecord } from '../types/chess';
import { toDanishSan } from '../utils/notation';

interface MoveStripProps {
  moveHistory: MoveRecord[];
  viewPly: number | null;
  onGoToPly: (ply: number | null) => void;
  onOpenDrawer: () => void;
}

export const MoveStrip: React.FC<MoveStripProps> = ({
  moveHistory,
  viewPly,
  onGoToPly,
  onOpenDrawer,
}) => {
  const endRef = useRef<HTMLDivElement | null>(null);
  const effectivePly = viewPly === null ? moveHistory.length : viewPly;

  useEffect(() => {
    if (viewPly === null) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'end', block: 'nearest' });
    }
  }, [moveHistory.length, viewPly]);

  const pairs: { num: number; w?: MoveRecord; b?: MoveRecord }[] = [];
  for (let i = 0; i < moveHistory.length; i += 2) {
    pairs.push({
      num: Math.floor(i / 2) + 1,
      w: moveHistory[i],
      b: moveHistory[i + 1],
    });
  }

  return (
    <div className="flex items-center gap-1 h-8 px-2 rounded-lg bg-slate-900/90 border border-slate-800 text-xs shrink-0">
      {moveHistory.length > 0 && (
        <div className="flex items-center shrink-0 border-r border-slate-800 pr-1">
          <button
            type="button"
            disabled={effectivePly === 0}
            onClick={() => onGoToPly(effectivePly - 1)}
            className="p-0.5 text-slate-300 disabled:opacity-30 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={effectivePly >= moveHistory.length}
            onClick={() => onGoToPly(effectivePly + 1)}
            className="p-0.5 text-slate-300 disabled:opacity-30 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex-1 flex items-center gap-2 overflow-x-auto no-scrollbar whitespace-nowrap font-mono-lcd text-[11px]">
        {pairs.length === 0 ? (
          <span className="text-slate-500 font-sans">
            Træk eller tryk på en brik for at starte...
          </span>
        ) : (
          pairs.map((p) => (
            <span key={p.num} className="inline-flex items-center gap-1">
              <span className="text-slate-500">{p.num}.</span>
              {p.w && (
                <button
                  type="button"
                  onClick={() => onGoToPly(p.w!.ply)}
                  className={
                    p.w.ply === effectivePly
                      ? 'px-1 py-0.2 rounded bg-amber-500/30 text-amber-200 font-bold cursor-pointer'
                      : 'text-slate-200 cursor-pointer'
                  }
                >
                  {toDanishSan(p.w.san)}
                </button>
              )}
              {p.b && (
                <button
                  type="button"
                  onClick={() => onGoToPly(p.b!.ply)}
                  className={
                    p.b.ply === effectivePly
                      ? 'px-1 py-0.2 rounded bg-amber-500/30 text-amber-200 font-bold cursor-pointer'
                      : 'text-slate-300 cursor-pointer'
                  }
                >
                  {toDanishSan(p.b.san)}
                </button>
              )}
            </span>
          ))
        )}
        <div ref={endRef} />
      </div>

      <button
        type="button"
        onClick={onOpenDrawer}
        className="inline-flex items-center gap-0.5 pl-1.5 border-l border-slate-800 text-[11px] font-semibold text-amber-400 hover:text-amber-300 shrink-0 cursor-pointer"
      >
        <span>Menu</span>
        <ChevronUp className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
