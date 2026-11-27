import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, Download, Save, Trash2, X } from 'lucide-react';
import type { SavedGameSlot } from '../types/chess';

interface SaveLoadModalProps {
  slots: (SavedGameSlot | null)[];
  currentFen: string;
  currentMovesCount: number;
  onSaveSlot: (slotNumber: number) => void;
  onLoadSlot: (slotNumber: number) => void;
  onDeleteSlot: (slotNumber: number) => void;
  onClose: () => void;
}

export const SaveLoadModal: React.FC<SaveLoadModalProps> = ({
  slots,
  currentFen,
  currentMovesCount,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onClose,
}) => {
  const [copiedFen, setCopiedFen] = useState(false);

  const handleCopyFen = () => {
    navigator.clipboard.writeText(currentFen).then(() => {
      setCopiedFen(true);
      setTimeout(() => setCopiedFen(false), 1800);
    });
  };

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
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-100">
              Hukommelsesbank — 12 Partier
            </h2>
            <p className="text-xs text-slate-400">
              Gem eller indlæs op til 12 partier ligesom på ChessGenius Pro
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyFen}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700 transition cursor-pointer"
            >
              {copiedFen ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  FEN kopieret
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Kopiér FEN
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 12 Slots Grid */}
        <div className="p-4 overflow-y-auto custom-scrollbar grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {slots.map((entry, idx) => {
            const slotNum = idx + 1;
            const formattedDate = entry
              ? new Date(entry.savedAt).toLocaleString('da-DK', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : null;

            return (
              <div
                key={slotNum}
                className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 transition ${
                  entry
                    ? 'bg-slate-800/75 border-slate-700'
                    : 'bg-slate-950/50 border-slate-800/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-lcd text-xs font-bold px-1.5 py-0.5 rounded bg-slate-900 text-amber-400 border border-slate-700">
                        #{String(slotNum).padStart(2, '0')}
                      </span>
                      <span className="text-xs font-semibold text-slate-100 truncate">
                        {entry ? entry.title : 'Tom plads'}
                      </span>
                    </div>
                    {entry ? (
                      <div className="text-[11px] text-slate-400 mt-1">
                        {entry.moveHistory.length} træk • Gemt {formattedDate}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 mt-1">
                        Klar til at gemme aktuelt parti ({currentMovesCount} træk)
                      </div>
                    )}
                  </div>

                  {entry && (
                    <button
                      type="button"
                      onClick={() => onDeleteSlot(slotNum)}
                      title="Slet plads"
                      className="p-1 rounded-md text-slate-400 hover:text-red-400 hover:bg-slate-900/60 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSaveSlot(slotNum)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-slate-700/80 hover:bg-amber-500 hover:text-slate-950 text-slate-200 text-xs font-semibold transition cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {entry ? 'Overskriv' : 'Gem her'}
                  </button>

                  {entry && (
                    <button
                      type="button"
                      onClick={() => {
                        onLoadSlot(slotNum);
                        onClose();
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 hover:text-slate-950 text-emerald-300 border border-emerald-500/40 text-xs font-semibold transition cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Indlæs
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
};
