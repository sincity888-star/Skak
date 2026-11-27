import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Cpu,
  Flame,
  Globe,
  GraduationCap,
  RotateCcw,
} from 'lucide-react';
import { OPENING_BOOKS_META, type OpeningBookId } from '../engine/openings';
import {
  PLAY_STYLES_META,
  type BlunderWarningData,
  type GameMode,
  type OnlineRoomDoc,
  type PlayStyle,
  type PuzzleItem,
  type PuzzleProgress,
} from '../types/chess';
import { formatEvalLabel, toDanishSan } from '../utils/notation';

interface ComputerDisplayProps {
  mode: GameMode;
  elo: number;
  playStyle: PlayStyle;
  openingBook: OpeningBookId;
  currentOpening: { eco: string; nameDa: string } | null;
  statusMessage: string;
  isAiThinking: boolean;
  evalCpWhite: number | null;
  mateWhite: number | null;
  blunderWarning: BlunderWarningData | null;
  activePuzzle?: PuzzleItem | null;
  puzzleProgress?: PuzzleProgress;
  onlineRoom?: OnlineRoomDoc | null;
  compact?: boolean;
  onUndoBlunder: () => void;
  onIgnoreBlunder: () => void;
}

export const ComputerDisplay: React.FC<ComputerDisplayProps> = ({
  mode,
  elo,
  playStyle,
  openingBook,
  currentOpening,
  statusMessage,
  isAiThinking,
  evalCpWhite,
  mateWhite,
  blunderWarning,
  activePuzzle,
  puzzleProgress,
  onlineRoom,
  compact = false,
  onUndoBlunder,
  onIgnoreBlunder,
}) => {
  const evalLabel = formatEvalLabel(evalCpWhite, mateWhite);

  if (compact) {
    return (
      <div className="rounded-xl bg-slate-900/95 border border-slate-800 px-2.5 py-1.5 shadow-inner shrink-0">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 text-amber-300 font-medium truncate">
            {mode === 'puzzle' && activePuzzle ? (
              <>
                <GraduationCap className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                <span className="truncate">
                  {activePuzzle.titleDa} ({activePuzzle.elo})
                </span>
              </>
            ) : mode === 'online' && onlineRoom ? (
              <>
                <Globe className="w-3.5 h-3.5 shrink-0 text-sky-400" />
                <span className="truncate">
                  Rum {onlineRoom.roomCode} • {onlineRoom.allowCoach ? 'Læringsrum' : 'Fair Play'}
                </span>
              </>
            ) : currentOpening ? (
              <>
                <BookOpen className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                <span className="truncate">
                  <span className="font-mono-lcd text-amber-400/80 mr-1">
                    {currentOpening.eco}
                  </span>
                  {currentOpening.nameDa}
                </span>
              </>
            ) : (
              <>
                <BookOpen className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                <span className="text-slate-300 truncate">{statusMessage}</span>
              </>
            )}
          </div>

          {mode === 'puzzle' && puzzleProgress ? (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono-lcd text-orange-300 font-bold shrink-0">
              <Flame className="w-3 h-3 text-orange-400" />
              {puzzleProgress.streak} • {puzzleProgress.rating}
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono-lcd text-emerald-300 font-bold shrink-0">
              {evalLabel}
            </span>
          )}
        </div>
        <div className="text-[10px] font-mono-lcd text-slate-400 truncate mt-0.5">
          {statusMessage}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 border border-slate-700/80 p-2.5 sm:p-3 shadow-inner shrink-0">
      {/* Top LCD Meta Row */}
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-lcd text-emerald-400/90 border-b border-slate-800 pb-1.5 mb-1.5">
        <div className="flex items-center gap-1.5 truncate">
          {mode === 'puzzle' ? (
            <>
              <GraduationCap className="w-3.5 h-3.5 shrink-0 text-amber-400" />
              <span className="truncate">
                TAKTIK-AKADEMI • DIN ELO {puzzleProgress?.rating ?? 1000} • STREAK{' '}
                {puzzleProgress?.streak ?? 0}
              </span>
            </>
          ) : mode === 'online' ? (
            <>
              <Globe className="w-3.5 h-3.5 shrink-0 text-sky-400" />
              <span className="truncate">
                ONLINE RUM {onlineRoom?.roomCode ?? ''} •{' '}
                {onlineRoom?.allowCoach ? 'LÆRINGSRUM' : 'FAIR PLAY'}
              </span>
            </>
          ) : (
            <>
              <Cpu
                className={`w-3.5 h-3.5 shrink-0 ${
                  isAiThinking ? 'animate-spin text-amber-400' : 'text-emerald-400'
                }`}
              />
              {mode === 'ai' ? (
                <span className="truncate">
                  CHESSGENIUS PRO • {elo} ELO •{' '}
                  {PLAY_STYLES_META[playStyle].label.toUpperCase()}
                </span>
              ) : (
                <span className="truncate">2 SPILLERE • LOKALT PARTI</span>
              )}
            </>
          )}
        </div>

        {mode !== 'puzzle' && (
          <span className="px-1.5 py-0.5 rounded bg-slate-800/90 text-slate-200 font-semibold shrink-0">
            EVAL {evalLabel}
          </span>
        )}
      </div>

      {/* Second LCD Row: Opening or Puzzle Motif */}
      <div className="flex items-center justify-between gap-2 text-xs mb-1">
        <div className="flex items-center gap-1.5 text-amber-300/95 font-medium truncate">
          <BookOpen className="w-3.5 h-3.5 shrink-0 text-amber-400" />
          {mode === 'puzzle' && activePuzzle ? (
            <span className="truncate">
              {activePuzzle.titleDa} • <span className="text-slate-300">{activePuzzle.motifDa}</span>
            </span>
          ) : currentOpening ? (
            <span className="truncate" title={`${currentOpening.eco} — ${currentOpening.nameDa}`}>
              <span className="font-mono-lcd text-amber-400/80 mr-1.5">
                {currentOpening.eco}
              </span>
              {currentOpening.nameDa}
            </span>
          ) : (
            <span className="text-slate-400 truncate">
              {mode === 'ai'
                ? `Bog: ${OPENING_BOOKS_META[openingBook].label}`
                : 'Klar til træk'}
            </span>
          )}
        </div>
      </div>

      {/* Status / Coach Ticker */}
      <div className="text-xs font-mono-lcd text-slate-300 truncate">{statusMessage}</div>

      {/* Desktop Inline Coach Blunder Warning Box */}
      {blunderWarning && (
        <div className="hidden lg:block mt-2.5 rounded-lg bg-amber-950/70 border border-amber-500/60 p-2.5 text-xs text-amber-100 shadow-lg">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-amber-200">{blunderWarning.reasonDa}</p>
              {blunderWarning.betterMove && (
                <p className="text-amber-300/90 mt-0.5">
                  Stærkere træk var{' '}
                  <span className="font-mono-lcd font-bold underline">
                    {toDanishSan(blunderWarning.betterMove.san)}
                  </span>
                  .
                </p>
              )}
              <div className="flex flex-wrap gap-2 mt-2">
                <button
                  type="button"
                  onClick={onUndoBlunder}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Fortryd & vis træk
                </button>
                <button
                  type="button"
                  onClick={onIgnoreBlunder}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 transition cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Spil alligevel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
