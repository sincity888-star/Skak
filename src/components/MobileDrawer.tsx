import React from 'react';
import { motion } from 'framer-motion';
import {
  Bot,
  Eye,
  FileText,
  Flag,
  FolderOpen,
  Handshake,
  Palette,
  RefreshCw,
  ShieldAlert,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BOARD_THEMES,
  type BoardThemeId,
  type GameMode,
  type MoveRecord,
} from '../types/chess';
import { toDanishSan } from '../utils/notation';

interface MobileDrawerProps {
  mode: GameMode;
  moveHistory: MoveRecord[];
  viewPly: number | null;
  isViewingHistory: boolean;
  isCoachAllowed: boolean;
  soundEnabled: boolean;
  showLegalMoves: boolean;
  coachWarnBlunders: boolean;
  boardTheme: BoardThemeId;
  savedCount: number;
  onGoToPly: (ply: number | null) => void;
  onContinueFromHereAi: () => void;
  onOpenPgn: () => void;
  onOpenSaveLoad: () => void;
  onToggleSound: () => void;
  onToggleShowLegal: () => void;
  onToggleCoachWarn: () => void;
  onFlipBoard: () => void;
  onChangeBoardTheme: (theme: BoardThemeId) => void;
  onOnlineOfferDraw?: () => void;
  onOnlineResign?: () => void;
  onClose: () => void;
}

export const MobileDrawer: React.FC<MobileDrawerProps> = ({
  mode,
  moveHistory,
  viewPly,
  isViewingHistory,
  isCoachAllowed,
  soundEnabled,
  showLegalMoves,
  coachWarnBlunders,
  boardTheme,
  savedCount,
  onGoToPly,
  onContinueFromHereAi,
  onOpenPgn,
  onOpenSaveLoad,
  onToggleSound,
  onToggleShowLegal,
  onToggleCoachWarn,
  onFlipBoard,
  onChangeBoardTheme,
  onOnlineOfferDraw,
  onOnlineResign,
  onClose,
}) => {
  const effectivePly = viewPly === null ? moveHistory.length : viewPly;
  const movePairs: { moveNumber: number; white?: MoveRecord; black?: MoveRecord }[] = [];
  for (let i = 0; i < moveHistory.length; i += 2) {
    movePairs.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: moveHistory[i],
      black: moveHistory[i + 1],
    });
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-end justify-center"
    >
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 380, damping: 34 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[84dvh] bg-slate-900 border-t border-slate-700 rounded-t-2xl flex flex-col shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom,12px)]"
      >
        <div className="px-4 pt-2.5 pb-3 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              ChessGenius Menu & Værktøjer
            </h3>
            <p className="text-[11px] text-slate-400">
              PGN, gemte partier, træner-indstillinger og trækhistorik
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto custom-scrollbar space-y-3.5">
          {/* PGN & 12 Memory Slots Row */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPgn();
              }}
              className="flex items-center justify-center gap-2 p-3 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-100 cursor-pointer"
            >
              <FileText className="w-4 h-4 text-amber-400" />
              PGN Import / Eksport
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSaveLoad();
              }}
              className="flex items-center justify-center gap-2 p-3 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-100 cursor-pointer"
            >
              <FolderOpen className="w-4 h-4 text-emerald-400" />
              Gemte partier ({savedCount}/12)
            </button>
          </div>

          {mode === 'online' && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onOnlineOfferDraw?.();
                  onClose();
                }}
                className="flex items-center justify-center gap-2 p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-semibold text-amber-200 cursor-pointer"
              >
                <Handshake className="w-4 h-4 text-amber-400" />
                Tilbyd remis
              </button>
              <button
                type="button"
                onClick={() => {
                  onOnlineResign?.();
                  onClose();
                }}
                className="flex items-center justify-center gap-2 p-2.5 rounded-xl bg-red-950/70 border border-red-500/40 text-xs font-semibold text-red-200 cursor-pointer"
              >
                <Flag className="w-4 h-4" />
                Opgiv kampen
              </button>
            </div>
          )}

          {/* Learning & Sound Toggles */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleShowLegal}
              className={`flex items-center justify-between p-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                showLegalMoves
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-800/70 border-slate-700 text-slate-400'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Eye className="w-4 h-4" />
                Mulige træk
              </span>
              <span className="font-mono-lcd">{showLegalMoves ? 'TIL' : 'FRA'}</span>
            </button>

            <button
              type="button"
              disabled={!isCoachAllowed}
              onClick={onToggleCoachWarn}
              className={`flex items-center justify-between p-2.5 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                coachWarnBlunders && isCoachAllowed
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-slate-800/70 border-slate-700 text-slate-400'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" />
                Fejl-advarsel
              </span>
              <span className="font-mono-lcd">
                {coachWarnBlunders && isCoachAllowed ? 'TIL' : 'FRA'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              className="flex items-center justify-between p-2.5 rounded-xl border bg-slate-800/80 border-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
                Lyd
              </span>
              <span className="font-mono-lcd">{soundEnabled ? 'TIL' : 'FRA'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onFlipBoard();
                onClose();
              }}
              className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl border bg-slate-800/80 border-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-amber-400" />
              Vend bræt
            </button>
          </div>

          {/* Board Theme Picker */}
          <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-2">
              <Palette className="w-4 h-4 text-amber-400" />
              Brættets farvetema
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((tId) => (
                <button
                  key={tId}
                  type="button"
                  onClick={() => onChangeBoardTheme(tId)}
                  className={`flex items-center gap-2 p-2 rounded-lg border text-xs font-medium cursor-pointer ${
                    boardTheme === tId
                      ? 'border-amber-400 bg-slate-800 text-amber-200'
                      : 'border-slate-800 bg-slate-900/60 text-slate-400'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full shrink-0 border border-white/20"
                    style={{
                      background: `linear-gradient(135deg, ${BOARD_THEMES[tId].lightSquare} 50%, ${BOARD_THEMES[tId].darkSquare} 50%)`,
                    }}
                  />
                  <span className="truncate">{BOARD_THEMES[tId].label.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Full Move History */}
          <div className="rounded-xl bg-slate-950/60 border border-slate-800 overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">Trækhistorik</span>
              {isViewingHistory && mode !== 'online' && (
                <button
                  type="button"
                  onClick={() => {
                    onContinueFromHereAi();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500 text-[11px] font-bold text-slate-950 cursor-pointer"
                >
                  <Bot className="w-3 h-3" />
                  Spil herfra mod AI
                </button>
              )}
            </div>
            <div className="max-h-44 overflow-y-auto custom-scrollbar p-2 font-mono-lcd text-xs">
              {movePairs.length === 0 ? (
                <div className="py-4 text-center text-slate-500 font-sans text-xs">
                  Ingen træk spillet endnu.
                </div>
              ) : (
                movePairs.map((pair) => (
                  <div
                    key={pair.moveNumber}
                    className="grid grid-cols-[2.5rem_1fr_1fr] py-1 px-2 rounded odd:bg-slate-800/35"
                  >
                    <span className="text-slate-500">{pair.moveNumber}.</span>
                    {pair.white ? (
                      <button
                        type="button"
                        onClick={() => {
                          onGoToPly(pair.white!.ply);
                          onClose();
                        }}
                        className={`text-left ${
                          pair.white.ply === effectivePly
                            ? 'text-amber-300 font-bold'
                            : 'text-slate-200'
                        }`}
                      >
                        {toDanishSan(pair.white.san)}
                      </button>
                    ) : (
                      <span />
                    )}
                    {pair.black ? (
                      <button
                        type="button"
                        onClick={() => {
                          onGoToPly(pair.black!.ply);
                          onClose();
                        }}
                        className={`text-left ${
                          pair.black.ply === effectivePly
                            ? 'text-amber-300 font-bold'
                            : 'text-slate-300'
                        }`}
                      >
                        {toDanishSan(pair.black.san)}
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
