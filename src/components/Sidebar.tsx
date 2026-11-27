import React, { useEffect, useRef, useState } from 'react';
import type { Color } from 'chess.js';
import {
  ArrowRight,
  Bot,
  Check,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Flag,
  FolderOpen,
  Globe,
  GraduationCap,
  Handshake,
  Lightbulb,
  Link2,
  Palette,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { buildRoomShareUrl } from '../services/firebaseMultiplayer';
import {
  BOARD_THEMES,
  type BoardThemeId,
  type GameMode,
  type MoveRecord,
  type OnlineRoomDoc,
} from '../types/chess';
import { toDanishSan } from '../utils/notation';

interface SidebarProps {
  mode: GameMode;
  playerColor: Color;
  moveHistory: MoveRecord[];
  viewPly: number | null;
  isViewingHistory: boolean;
  canUndo: boolean;
  canHint: boolean;
  isHintLoading: boolean;
  isCoachAllowed: boolean;
  soundEnabled: boolean;
  showLegalMoves: boolean;
  coachWarnBlunders: boolean;
  boardTheme: BoardThemeId;
  savedCount: number;
  puzzleStatus?: 'solving' | 'wrong' | 'solved';
  onlineRoom?: OnlineRoomDoc | null;
  onGoToPly: (ply: number | null) => void;
  onContinueFromHereAi: () => void;
  onOpenNewGame: () => void;
  onOpenOnline: () => void;
  onOpenPuzzles: () => void;
  onOpenPgn: () => void;
  onUndo: () => void;
  onFlipBoard: () => void;
  onToggleSound: () => void;
  onRequestHint: () => void;
  onOpenSaveLoad: () => void;
  onToggleShowLegal: () => void;
  onToggleCoachWarn: () => void;
  onChangeBoardTheme: (theme: BoardThemeId) => void;
  onNextPuzzle?: () => void;
  onRetryPuzzle?: () => void;
  onOnlineOfferDraw?: () => void;
  onOnlineRespondDraw?: (accept: boolean) => void;
  onOnlineResign?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  mode,
  playerColor,
  moveHistory,
  viewPly,
  isViewingHistory,
  canUndo,
  canHint,
  isHintLoading,
  isCoachAllowed,
  soundEnabled,
  showLegalMoves,
  coachWarnBlunders,
  boardTheme,
  savedCount,
  puzzleStatus,
  onlineRoom,
  onGoToPly,
  onContinueFromHereAi,
  onOpenNewGame,
  onOpenOnline,
  onOpenPuzzles,
  onOpenPgn,
  onUndo,
  onFlipBoard,
  onToggleSound,
  onRequestHint,
  onOpenSaveLoad,
  onToggleShowLegal,
  onToggleCoachWarn,
  onChangeBoardTheme,
  onNextPuzzle,
  onRetryPuzzle,
  onOnlineOfferDraw,
  onOnlineRespondDraw,
  onOnlineResign,
}) => {
  const historyEndRef = useRef<HTMLDivElement | null>(null);
  const [copiedRoomLink, setCopiedRoomLink] = useState(false);

  useEffect(() => {
    if (viewPly === null) {
      historyEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [moveHistory.length, viewPly]);

  const effectivePly = viewPly === null ? moveHistory.length : viewPly;

  const movePairs: { moveNumber: number; white?: MoveRecord; black?: MoveRecord }[] = [];
  for (let i = 0; i < moveHistory.length; i += 2) {
    movePairs.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: moveHistory[i],
      black: moveHistory[i + 1],
    });
  }

  const incomingDrawOffer =
    mode === 'online' &&
    onlineRoom?.drawOfferBy &&
    onlineRoom.drawOfferBy !== playerColor;

  return (
    <div className="flex flex-col md:max-lg:portrait:grid md:max-lg:portrait:grid-cols-2 h-full gap-2 min-h-0">
      <div className="flex flex-col gap-2 shrink-0">
        {/* Top Mode Launcher Row: Nyt spil, Online, Opgaver, PGN */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={onOpenNewGame}
            className="flex flex-col sm:flex-row items-center justify-center gap-1 px-2 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow transition cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Nyt spil</span>
          </button>

          <button
            type="button"
            onClick={onOpenOnline}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1 px-2 py-2 rounded-xl border font-semibold text-xs transition cursor-pointer ${
              mode === 'online'
                ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5 shrink-0 text-sky-400" />
            <span>Online</span>
          </button>

          <button
            type="button"
            onClick={onOpenPuzzles}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1 px-2 py-2 rounded-xl border font-semibold text-xs transition cursor-pointer ${
              mode === 'puzzle'
                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            <span>Opgaver</span>
          </button>

          <button
            type="button"
            onClick={onOpenPgn}
            className="flex flex-col sm:flex-row items-center justify-center gap-1 px-2 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs transition cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 shrink-0 text-amber-400" />
            <span>PGN</span>
          </button>
        </div>

        {/* Secondary Console Action Row */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-slate-200 border border-slate-700/80 text-xs font-medium transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>{mode === 'puzzle' ? 'Prøv igen' : 'Fortryd'}</span>
          </button>

          <button
            type="button"
            onClick={onRequestHint}
            disabled={!canHint || isHintLoading}
            className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 disabled:pointer-events-none text-sky-300 border border-sky-500/40 text-xs font-medium transition cursor-pointer"
          >
            <Lightbulb className={`w-3.5 h-3.5 shrink-0 ${isHintLoading ? 'animate-pulse' : ''}`} />
            <span>Forslag</span>
          </button>

          <button
            type="button"
            onClick={onOpenSaveLoad}
            className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700/80 text-xs font-medium transition cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5 shrink-0 text-amber-400" />
            <span>Gem ({savedCount})</span>
          </button>

          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={onFlipBoard}
              title="Vend skakbræt"
              className="flex items-center justify-center rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700/80 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? 'Slå lyd fra' : 'Slå lyd til'}
              className="flex items-center justify-center rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700/80 transition cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>
          </div>
        </div>

        {/* Mode-Specific Contextual Strip: Puzzle Banner OR Online Room Controls OR Learning Toggles */}
        {mode === 'puzzle' ? (
          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-300 font-medium">
              {puzzleStatus === 'solved'
                ? 'Opgave løst!'
                : puzzleStatus === 'wrong'
                ? 'Forkert træk — prøv igen!'
                : 'Find den vindende kombination'}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {puzzleStatus === 'wrong' && onRetryPuzzle && (
                <button
                  type="button"
                  onClick={onRetryPuzzle}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 cursor-pointer"
                >
                  Nulstil
                </button>
              )}
              {onNextPuzzle && (
                <button
                  type="button"
                  onClick={onNextPuzzle}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950 cursor-pointer"
                >
                  <span>Næste opgave</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ) : mode === 'online' && onlineRoom ? (
          <div className="rounded-xl bg-slate-900/90 border border-sky-500/30 p-2.5 space-y-2">
            {incomingDrawOffer && (
              <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-amber-500/15 border border-amber-400/50 text-xs text-amber-200">
                <span className="font-semibold">Modstander tilbyder remis!</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOnlineRespondDraw?.(true)}
                    className="px-2 py-1 rounded bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                  >
                    Acceptér
                  </button>
                  <button
                    type="button"
                    onClick={() => onOnlineRespondDraw?.(false)}
                    className="px-2 py-1 rounded bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer"
                  >
                    Afslå
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(buildRoomShareUrl(onlineRoom.roomCode));
                  setCopiedRoomLink(true);
                  setTimeout(() => setCopiedRoomLink(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-sky-300 border border-slate-700 cursor-pointer"
              >
                {copiedRoomLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Link kopieret
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5" />
                    Del rum ({onlineRoom.roomCode})
                  </>
                )}
              </button>

              {onlineRoom.status === 'playing' && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={onlineRoom.drawOfferBy === playerColor}
                    onClick={onOnlineOfferDraw}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs text-slate-200 border border-slate-700 cursor-pointer"
                  >
                    <Handshake className="w-3.5 h-3.5 text-amber-400" />
                    <span>Remis</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOnlineResign}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/70 text-xs text-red-200 border border-red-500/40 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>Opgiv</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-slate-900/85 border border-slate-800 p-2 shrink-0 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Læring & Bræt
              </span>
              <div className="flex items-center gap-1">
                <Palette className="w-3.5 h-3.5 text-slate-400 mr-0.5" />
                {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((tId) => (
                  <button
                    key={tId}
                    type="button"
                    onClick={() => onChangeBoardTheme(tId)}
                    title={BOARD_THEMES[tId].label}
                    className={`w-4.5 h-4.5 rounded-full border transition cursor-pointer ${
                      boardTheme === tId
                        ? 'ring-2 ring-amber-400 border-white scale-105'
                        : 'border-slate-600 opacity-75 hover:opacity-100'
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${BOARD_THEMES[tId].lightSquare} 50%, ${BOARD_THEMES[tId].darkSquare} 50%)`,
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onToggleShowLegal}
                className={`flex items-center justify-between gap-1 px-2 py-1 rounded-lg border text-xs font-medium transition cursor-pointer ${
                  showLegalMoves
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-800/60 border-slate-700/70 text-slate-400'
                }`}
              >
                <span className="flex items-center gap-1 truncate">
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                  Mulige træk
                </span>
                <span className="text-[10px] font-mono-lcd">{showLegalMoves ? 'TIL' : 'FRA'}</span>
              </button>

              <button
                type="button"
                disabled={!isCoachAllowed}
                onClick={onToggleCoachWarn}
                className={`flex items-center justify-between gap-1 px-2 py-1 rounded-lg border text-xs font-medium transition cursor-pointer disabled:opacity-40 ${
                  coachWarnBlunders && isCoachAllowed
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-slate-800/60 border-slate-700/70 text-slate-400'
                }`}
              >
                <span className="flex items-center gap-1 truncate">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  Fejl-advarsel
                </span>
                <span className="text-[10px] font-mono-lcd">
                  {coachWarnBlunders && isCoachAllowed ? 'TIL' : 'FRA'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Move History + Step-by-Step Replay Bar */}
      <div className="flex-1 min-h-0 rounded-xl bg-slate-900/85 border border-slate-800 flex flex-col overflow-hidden">
        {/* Header + Replay Stepper Buttons */}
        <div className="px-2.5 py-1.5 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <span className="text-xs font-semibold text-slate-300 truncate">
            Trækhistorik {isViewingHistory ? `(${effectivePly}/${moveHistory.length})` : ''}
          </span>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              title="Første træk"
              disabled={moveHistory.length === 0 || effectivePly === 0}
              onClick={() => onGoToPly(0)}
              className="p-1 rounded hover:bg-slate-800 disabled:opacity-30 text-slate-300 cursor-pointer"
            >
              <ChevronFirst className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Forrige træk"
              disabled={moveHistory.length === 0 || effectivePly === 0}
              onClick={() => onGoToPly(effectivePly - 1)}
              className="p-1 rounded hover:bg-slate-800 disabled:opacity-30 text-slate-300 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Næste træk"
              disabled={effectivePly >= moveHistory.length}
              onClick={() => onGoToPly(effectivePly + 1)}
              className="p-1 rounded hover:bg-slate-800 disabled:opacity-30 text-slate-300 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Seneste træk (Live)"
              disabled={viewPly === null}
              onClick={() => onGoToPly(null)}
              className="p-1 rounded hover:bg-slate-800 disabled:opacity-30 text-slate-300 cursor-pointer"
            >
              <ChevronLast className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Banner when stepping through history: Play from here against AI! */}
        {isViewingHistory && mode !== 'online' && (
          <div className="px-2.5 py-1.5 bg-amber-500/15 border-b border-amber-500/30 flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] text-amber-200 truncate">
              Gennemspiller træk {effectivePly} af {moveHistory.length}
            </span>
            <button
              type="button"
              onClick={onContinueFromHereAi}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-[11px] font-bold text-slate-950 shrink-0 cursor-pointer"
            >
              <Bot className="w-3 h-3" />
              Spil herfra mod AI
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto custom-scrollbar p-2">
          {movePairs.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500 text-center px-4">
              Ingen træk endnu. Klik eller træk en brik for at begynde.
            </div>
          ) : (
            <div className="space-y-0.5 font-mono-lcd text-xs">
              {movePairs.map((pair) => {
                const isSelectedWhite = pair.white?.ply === effectivePly;
                const isSelectedBlack = pair.black?.ply === effectivePly;

                return (
                  <div
                    key={pair.moveNumber}
                    className="grid grid-cols-[2.3rem_1fr_1fr] items-center px-1.5 py-0.5 rounded-md odd:bg-slate-800/35"
                  >
                    <span className="text-slate-500">{pair.moveNumber}.</span>
                    {pair.white ? (
                      <button
                        type="button"
                        onClick={() => onGoToPly(pair.white!.ply)}
                        className={`text-left px-1.5 py-0.5 rounded transition cursor-pointer ${
                          isSelectedWhite
                            ? 'bg-amber-500/30 text-amber-200 font-bold'
                            : 'text-slate-200 hover:bg-slate-800'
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
                        onClick={() => onGoToPly(pair.black!.ply)}
                        className={`text-left px-1.5 py-0.5 rounded transition cursor-pointer ${
                          isSelectedBlack
                            ? 'bg-amber-500/30 text-amber-200 font-bold'
                            : 'text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {toDanishSan(pair.black.san)}
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>
                );
              })}
              <div ref={historyEndRef} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
