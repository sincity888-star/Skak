import React from 'react';
import { motion } from 'framer-motion';
import type { Color } from 'chess.js';
import { Award, Download, Eye, PlusCircle, RotateCcw } from 'lucide-react';
import type { GameEndStatus, GameMode, OnlineRoomDoc } from '../types/chess';

interface GameOverModalProps {
  status: GameEndStatus;
  winner: Color | null;
  mode: GameMode;
  playerColor: Color;
  movesCount: number;
  openingName?: string;
  onlineRoom?: OnlineRoomDoc | null;
  onQuickRematch: () => void;
  onDownloadPgn: () => void;
  onOpenNewGameSetup: () => void;
  onDismiss: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  status,
  winner,
  mode,
  playerColor,
  movesCount,
  openingName,
  onlineRoom,
  onQuickRematch,
  onDownloadPgn,
  onOpenNewGameSetup,
  onDismiss,
}) => {
  if (status === 'playing') return null;

  let headline = 'Remis!';
  let subtitle = 'Partiet endte uafgjort.';
  const winnerLabel = winner === 'w' ? 'Hvid' : 'Sort';

  if (status === 'checkmate') {
    if (mode === 'ai' || mode === 'online') {
      const playerWon = winner === playerColor;
      headline = playerWon ? 'Tillykke — Skakmat!' : 'Skakmat — Modstanderen vandt';
      subtitle = playerWon
        ? `Flot spillet! Du vandt som ${winnerLabel}.`
        : `${winnerLabel} satte din konge skakmat.`;
    } else {
      headline = `Skakmat — ${winnerLabel} vinder!`;
      subtitle = `Partiet blev afgjort efter ${Math.ceil(movesCount / 2)} træk.`;
    }
  } else if (status === 'timeout') {
    if (mode === 'ai' || mode === 'online') {
      const playerWon = winner === playerColor;
      headline = playerWon ? 'Sejr på tid!' : 'Tiden udløb!';
      subtitle = playerWon
        ? 'Din modstanders betænkningstid løb ud.'
        : 'Dit skakur nåede 00:00.';
    } else {
      headline = `Fald på tid — ${winnerLabel} vinder!`;
      subtitle = `${winner === 'w' ? 'Sorts' : 'Hvids'} betænkningstid udløb.`;
    }
  } else if (status === 'resigned') {
    const playerWon = winner === playerColor;
    headline = playerWon ? 'Modstanderen opgav — Du vandt!' : 'Du opgav partiet';
    subtitle = `${winnerLabel} vinder partiet.`;
  } else if (status === 'draw_agreed') {
    headline = 'Aftalt remis!';
    subtitle = 'Begge spillere accepterede remis.';
  } else if (status === 'stalemate') {
    headline = 'Pat — Remis!';
    subtitle = 'Spilleren i trækket har ingen lovlige træk, og kongen står ikke i skak.';
  } else if (status === 'draw_repetition') {
    headline = 'Remis ved trækgentagelse';
    subtitle = 'Samme stilling er opstået tre gange.';
  } else if (status === 'draw_insufficient') {
    headline = 'Remis — Utilstrækkeligt materiale';
    subtitle = 'Ingen af spillerne har brikker nok til at sætte skakmat.';
  } else if (status === 'draw_50move') {
    headline = 'Remis — 50-træksreglen';
    subtitle = '50 træk uden bondetræk eller slag.';
  }

  const myRematchSent =
    mode === 'online' && onlineRoom?.rematchOfferBy === playerColor;
  const opponentRematchWaiting =
    mode === 'online' &&
    onlineRoom?.rematchOfferBy &&
    onlineRoom.rematchOfferBy !== playerColor;

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-slate-900 border border-amber-500/40 rounded-2xl p-5 sm:p-6 max-w-sm w-full text-center shadow-2xl"
      >
        <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center mx-auto mb-3 text-amber-400">
          <Award className="w-6 h-6" />
        </div>

        <h2 className="text-lg sm:text-xl font-bold text-slate-100">{headline}</h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1.5">{subtitle}</p>

        {openingName && (
          <div className="mt-3 px-3 py-1.5 rounded-lg bg-slate-800/80 text-[11px] text-amber-300 font-medium">
            Åbning: {openingName}
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            disabled={Boolean(myRematchSent)}
            onClick={onQuickRematch}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-bold text-sm shadow-md transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            {myRematchSent
              ? 'Venter på modstanders svar...'
              : opponentRematchWaiting
              ? 'Acceptér revanche (skift farve)!'
              : mode === 'online'
              ? 'Tilbyd revanche i rummet'
              : 'Spil revanche'}
          </button>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={onDownloadPgn}
              className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              PGN
            </button>

            <button
              type="button"
              onClick={onOpenNewGameSetup}
              className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Nyt spil
            </button>

            <button
              type="button"
              onClick={onDismiss}
              className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold transition cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              Bræt
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
