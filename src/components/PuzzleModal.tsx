import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Flame, GraduationCap, Play, Trophy, X } from 'lucide-react';
import { CHESS_PUZZLES, PUZZLE_CATEGORIES_META } from '../data/puzzles';
import type { PuzzleCategory, PuzzleItem, PuzzleProgress } from '../types/chess';

interface PuzzleModalProps {
  currentCategory: PuzzleCategory | 'all';
  progress: PuzzleProgress;
  onStartPuzzle: (category: PuzzleCategory | 'all', specific?: PuzzleItem) => void;
  onClose: () => void;
}

export const PuzzleModal: React.FC<PuzzleModalProps> = ({
  currentCategory,
  progress,
  onStartPuzzle,
  onClose,
}) => {
  const [selectedCat, setSelectedCat] = useState<PuzzleCategory | 'all'>(currentCategory);

  const filteredPuzzles =
    selectedCat === 'all'
      ? CHESS_PUZZLES
      : CHESS_PUZZLES.filter((p) => p.category === selectedCat);

  const solvedTotal = progress.solvedIds.length;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-100">
                ChessGenius Taktik-Akademi
              </h2>
              <p className="text-xs text-slate-400">
                Træn matbilleder, taktiske kombinationer og slutspil med trinvis hjælp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stats Banner */}
        <div className="grid grid-cols-3 gap-2.5 px-5 py-3 bg-slate-950/70 border-b border-slate-800 shrink-0">
          <div className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 flex items-center gap-2.5">
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <div className="text-[10px] uppercase text-slate-400">Taktik-ELO</div>
              <div className="text-sm font-mono-lcd font-bold text-emerald-400">
                {progress.rating}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 flex items-center gap-2.5">
            <Flame className="w-4 h-4 text-orange-400 shrink-0" />
            <div>
              <div className="text-[10px] uppercase text-slate-400">Streak</div>
              <div className="text-sm font-mono-lcd font-bold text-orange-300">
                {progress.streak} <span className="text-[10px] text-slate-500">(rekord {progress.bestStreak})</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
            <div>
              <div className="text-[10px] uppercase text-slate-400">Løst</div>
              <div className="text-sm font-mono-lcd font-bold text-sky-300">
                {solvedTotal} / {CHESS_PUZZLES.length}
              </div>
            </div>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="px-5 pt-3 pb-2 flex flex-wrap gap-1.5 shrink-0">
          {(Object.keys(PUZZLE_CATEGORIES_META) as (PuzzleCategory | 'all')[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCat(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                selectedCat === cat
                  ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                  : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-slate-500'
              }`}
            >
              {PUZZLE_CATEGORIES_META[cat].labelDa}
            </button>
          ))}
        </div>

        {/* Puzzle Cards List */}
        <div className="p-5 pt-2 overflow-y-auto custom-scrollbar grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {filteredPuzzles.map((p) => {
            const isSolved = progress.solvedIds.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onStartPuzzle(selectedCat, p);
                  onClose();
                }}
                className={`p-3 rounded-xl border text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                  isSolved
                    ? 'bg-emerald-950/25 border-emerald-500/35 hover:border-emerald-400'
                    : 'bg-slate-800/70 border-slate-700/90 hover:border-amber-400/70'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-lcd text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-950 text-amber-300">
                      {p.elo}
                    </span>
                    <span className="text-xs font-bold text-slate-100 truncate">
                      {p.titleDa}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 truncate">
                    Motiv: {p.motifDa}
                  </div>
                </div>
                {isSolved ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Play className="w-4 h-4 text-amber-400 shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 flex items-center justify-between bg-slate-950/70 shrink-0">
          <span className="text-xs text-slate-400">
            {PUZZLE_CATEGORIES_META[selectedCat].subtitleDa}
          </span>
          <button
            type="button"
            onClick={() => {
              onStartPuzzle(selectedCat);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer"
          >
            <Play className="w-4 h-4" />
            Start næste uløste
          </button>
        </div>
      </motion.div>
    </div>
  );
};
