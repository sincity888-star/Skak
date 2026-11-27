import React from 'react';
import type { Color, PieceSymbol } from 'chess.js';
import { Bot, Clock, User, Wifi } from 'lucide-react';
import { Piece } from './Piece';

interface PlayerBarProps {
  label: string;
  sublabel?: string;
  color: Color;
  isAi: boolean;
  isActiveTurn: boolean;
  isThinking?: boolean;
  capturedPieces: PieceSymbol[];
  capturedPiecesColor: Color;
  materialAdvantage: number;
  clockMs?: number | null;
  isOnlineConnected?: boolean | null;
}

function formatChessClock(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < 10000) {
    const secs = Math.floor(clamped / 1000);
    const tenths = Math.floor((clamped % 1000) / 100);
    return `0:${String(secs).padStart(2, '0')}.${tenths}`;
  }
  const totalSeconds = Math.ceil(clamped / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  label,
  sublabel,
  color,
  isAi,
  isActiveTurn,
  isThinking = false,
  capturedPieces,
  capturedPiecesColor,
  materialAdvantage,
  clockMs = null,
  isOnlineConnected = null,
}) => {
  const isLowTime = clockMs !== null && clockMs > 0 && clockMs < 20000;
  const isFlagged = clockMs !== null && clockMs <= 0;

  return (
    <div
      className={`flex items-center justify-between gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl border transition-colors ${
        isActiveTurn
          ? 'bg-slate-800/95 border-amber-500/55 shadow-md'
          : 'bg-slate-900/75 border-slate-800/90'
      }`}
    >
      {/* Left: Avatar + Name + Online Status */}
      <div className="flex items-center gap-2 min-w-0">
        <div
          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 border ${
            color === 'w'
              ? 'bg-slate-100 text-slate-900 border-slate-300'
              : 'bg-zinc-900 text-slate-100 border-slate-700'
          }`}
        >
          {isAi ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-xs sm:text-sm font-semibold text-slate-100 truncate">
              {label}
            </span>
            {isOnlineConnected !== null && (
              <span
                title={isOnlineConnected ? 'Online i rummet' : 'Forbindelse venter...'}
                className="inline-flex items-center"
              >
                <Wifi
                  className={`w-3 h-3 ${
                    isOnlineConnected ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                />
              </span>
            )}
            {isActiveTurn && (
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isThinking ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'
                }`}
              />
            )}
          </div>
          {sublabel && (
            <div className="text-[10px] sm:text-[11px] text-slate-400 truncate leading-tight">
              {sublabel}
            </div>
          )}
        </div>
      </div>

      {/* Right: Captured Pieces + Advantage + Digital Chess Clock */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <div className="flex items-center -space-x-1.5 max-w-[110px] sm:max-w-[175px] overflow-hidden py-0.5">
          {capturedPieces.map((p, idx) => (
            <div key={`${p}-${idx}`} className="w-4 h-4 sm:w-4.5 sm:h-4.5 shrink-0">
              <Piece type={p} color={capturedPiecesColor} />
            </div>
          ))}
        </div>

        {materialAdvantage > 0 && (
          <span className="text-[10px] sm:text-[11px] font-mono-lcd font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            +{materialAdvantage}
          </span>
        )}

        {clockMs !== null && (
          <div
            className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg font-mono-lcd text-xs sm:text-sm font-bold border transition-colors ${
              isFlagged
                ? 'bg-red-950 text-red-300 border-red-500'
                : isLowTime && isActiveTurn
                ? 'bg-red-500/25 text-red-200 border-red-400 animate-pulse'
                : isActiveTurn
                ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-xs'
                : 'bg-slate-950/90 text-slate-300 border-slate-700/90'
            }`}
          >
            <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 opacity-80" />
            <span>{formatChessClock(clockMs)}</span>
          </div>
        )}
      </div>
    </div>
  );
};
