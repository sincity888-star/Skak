import React from 'react';
import { motion } from 'framer-motion';
import type { Color, PieceSymbol } from 'chess.js';
import { Piece } from './Piece';

interface PromotionModalProps {
  color: Color;
  onSelect: (piece: PieceSymbol) => void;
  onCancel: () => void;
}

const PROMOTION_OPTIONS: { type: PieceSymbol; labelDa: string }[] = [
  { type: 'q', labelDa: 'Dronning' },
  { type: 'r', labelDa: 'Tårn' },
  { type: 'b', labelDa: 'Løber' },
  { type: 'n', labelDa: 'Springer' },
];

export const PromotionModal: React.FC<PromotionModalProps> = ({
  color,
  onSelect,
  onCancel,
}) => {
  return (
    <div
      onClick={onCancel}
      className="absolute inset-0 z-40 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-amber-500/40 rounded-2xl p-4 sm:p-5 shadow-2xl max-w-xs w-full text-center"
      >
        <h3 className="text-sm sm:text-base font-bold text-slate-100 mb-1">
          Bonde-forvandling
        </h3>
        <p className="text-xs text-slate-400 mb-3.5">
          Vælg hvilken officer bonden skal forvandles til:
        </p>

        <div className="grid grid-cols-2 gap-2.5">
          {PROMOTION_OPTIONS.map((opt) => (
            <button
              key={opt.type}
              type="button"
              onClick={() => onSelect(opt.type)}
              className="group flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl bg-slate-800/90 hover:bg-amber-500/20 border border-slate-700 hover:border-amber-400/70 transition-all cursor-pointer"
            >
              <div className="w-11 h-11 sm:w-12 sm:h-12 group-hover:scale-110 transition-transform">
                <Piece type={opt.type} color={color} />
              </div>
              <span className="text-xs font-semibold text-slate-200 group-hover:text-amber-300">
                {opt.labelDa}
              </span>
            </button>
          ))}
        </div>
      </motion.div>
    </div>
  );
};
