import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Bot, Clock, Shuffle, Users, X } from 'lucide-react';
import { OPENING_BOOKS_META, type OpeningBookId } from '../engine/openings';
import {
  DIFFICULTY_PRESETS,
  PLAY_STYLES_META,
  TIME_CONTROL_PRESETS,
  type GameConfig,
  type PlayerColorChoice,
  type PlayStyle,
} from '../types/chess';

interface NewGameModalProps {
  initialMode: 'ai' | 'pass';
  initialElo: number;
  initialPlayStyle: PlayStyle;
  initialOpeningBook: OpeningBookId;
  initialTimeControlId: string;
  onStart: (config: GameConfig) => void;
  onClose: () => void;
}

export const NewGameModal: React.FC<NewGameModalProps> = ({
  initialMode,
  initialElo,
  initialPlayStyle,
  initialOpeningBook,
  initialTimeControlId,
  onStart,
  onClose,
}) => {
  const [mode, setMode] = useState<'ai' | 'pass'>(initialMode);
  const [elo, setElo] = useState<number>(initialElo);
  const [colorChoice, setColorChoice] = useState<PlayerColorChoice>('w');
  const [playStyle, setPlayStyle] = useState<PlayStyle>(initialPlayStyle);
  const [openingBook, setOpeningBook] = useState<OpeningBookId>(initialOpeningBook);
  const [timeControlId, setTimeControlId] = useState<string>(initialTimeControlId);

  const activePreset = DIFFICULTY_PRESETS.reduce((best, curr) =>
    Math.abs(curr.elo - elo) < Math.abs(best.elo - elo) ? curr : best
  );

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-700/90 rounded-2xl w-full max-w-lg max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-100">
              Nyt parti — ChessGenius Pro
            </h2>
            <p className="text-xs text-slate-400">
              Vælg spiltilstand, betænkningstid, sværhedsgrad og åbningsbog
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-4">
          {/* Mode Selector */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setMode('ai')}
              className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition cursor-pointer ${
                mode === 'ai'
                  ? 'bg-amber-500/15 border-amber-400 text-slate-100'
                  : 'bg-slate-800/70 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Bot className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <div className="text-xs sm:text-sm font-bold">Mod Computer</div>
                <div className="text-[11px] opacity-80">Stockfish AI (600–2200)</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMode('pass')}
              className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition cursor-pointer ${
                mode === 'pass'
                  ? 'bg-amber-500/15 border-amber-400 text-slate-100'
                  : 'bg-slate-800/70 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <div className="text-xs sm:text-sm font-bold">2 Spillere</div>
                <div className="text-[11px] opacity-80">Lokalt på samme skærm</div>
              </div>
            </button>
          </div>

          {/* Chess Clock / Time Control Selector */}
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>Skakur / Betænkningstid</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {TIME_CONTROL_PRESETS.map((tc) => (
                <button
                  key={tc.id}
                  type="button"
                  onClick={() => setTimeControlId(tc.id)}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer truncate ${
                    timeControlId === tc.id
                      ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                      : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {tc.labelDa}
                </button>
              ))}
            </div>
          </div>

          {mode === 'ai' && (
            <>
              {/* Color Choice */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Din brikfarve
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'w' as const, label: 'Hvid', dot: 'bg-white border-slate-400' },
                    { id: 'random' as const, label: 'Tilfældig', icon: true },
                    { id: 'b' as const, label: 'Sort', dot: 'bg-zinc-950 border-slate-500' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setColorChoice(item.id)}
                      className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                        colorChoice === item.id
                          ? 'bg-slate-800 border-amber-400 text-amber-200'
                          : 'bg-slate-800/45 border-slate-700/80 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {item.icon ? (
                        <Shuffle className="w-3.5 h-3.5 text-amber-400" />
                      ) : (
                        <span className={`w-3.5 h-3.5 rounded-full border ${item.dot}`} />
                      )}
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* ELO Slider + Presets */}
              <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">
                    Sværhedsgrad: <span className="text-amber-300">{activePreset.nameDa}</span>
                  </span>
                  <span className="font-mono-lcd text-sm font-bold text-emerald-400">
                    {elo} ELO
                  </span>
                </div>

                <input
                  type="range"
                  min={600}
                  max={2200}
                  step={25}
                  value={elo}
                  onChange={(e) => setElo(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />

                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {DIFFICULTY_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setElo(p.elo)}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium border transition cursor-pointer ${
                        elo === p.elo
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                          : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {p.nameDa} ({p.elo})
                    </button>
                  ))}
                </div>
              </div>

              {/* Playing Style */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Computerens spillestil
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(PLAY_STYLES_META) as PlayStyle[]).map((styleKey) => (
                    <button
                      key={styleKey}
                      type="button"
                      onClick={() => setPlayStyle(styleKey)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        playStyle === styleKey
                          ? 'bg-slate-800 border-amber-400/80 text-slate-100'
                          : 'bg-slate-800/40 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <div className="text-xs font-bold">
                        {PLAY_STYLES_META[styleKey].label}
                      </div>
                      <div className="text-[10px] leading-snug opacity-80 mt-0.5">
                        {PLAY_STYLES_META[styleKey].description}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Opening Book */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Åbningsbog
                </label>
                <select
                  value={openingBook}
                  onChange={(e) => setOpeningBook(e.target.value as OpeningBookId)}
                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-xs sm:text-sm text-slate-100 focus:outline-none focus:border-amber-400"
                >
                  {(Object.keys(OPENING_BOOKS_META) as OpeningBookId[]).map((bId) => (
                    <option key={bId} value={bId}>
                      {OPENING_BOOKS_META[bId].label} — {OPENING_BOOKS_META[bId].description}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-800 flex items-center justify-end gap-2.5 shrink-0 bg-slate-900/95">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs sm:text-sm font-medium transition cursor-pointer"
          >
            Annuller
          </button>
          <button
            type="button"
            onClick={() => {
              onStart({
                mode,
                playerColorChoice: colorChoice,
                elo,
                playStyle,
                openingBook,
                timeControlId,
              });
              onClose();
            }}
            className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm shadow-lg transition cursor-pointer"
          >
            Start parti
          </button>
        </div>
      </motion.div>
    </div>
  );
};
