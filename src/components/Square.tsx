import React from 'react';
import { motion } from 'framer-motion';
import type { Color, PieceSymbol, Square as ChessSquare } from 'chess.js';
import { Piece } from './Piece';

interface SquareProps {
  square: ChessSquare;
  isLight: boolean;
  lightColor: string;
  darkColor: string;
  coordColor: string;
  showRankCoord?: string;
  showFileCoord?: string;
  piece: { type: PieceSymbol; color: Color } | null;
  isSelected: boolean;
  isLastMoveFrom: boolean;
  isLastMoveTo: boolean;
  isLegalEmpty: boolean;
  isLegalCapture: boolean;
  isKingInCheck: boolean;
  isHintFrom: boolean;
  isHintTo: boolean;
  isDragOrigin: boolean;
  isDragHover: boolean;
  canInteractPiece: boolean;
  onPointerDownSquare: (e: React.PointerEvent<HTMLDivElement>, sq: ChessSquare) => void;
}

export const Square: React.FC<SquareProps> = React.memo(
  ({
    square,
    isLight,
    lightColor,
    darkColor,
    coordColor,
    showRankCoord,
    showFileCoord,
    piece,
    isSelected,
    isLastMoveFrom,
    isLastMoveTo,
    isLegalEmpty,
    isLegalCapture,
    isKingInCheck,
    isHintFrom,
    isHintTo,
    isDragOrigin,
    isDragHover,
    canInteractPiece,
    onPointerDownSquare,
  }) => {
    const baseBg = isLight ? lightColor : darkColor;

    return (
      <div
        data-square={square}
        onPointerDown={(e) => onPointerDownSquare(e, square)}
        className={`relative w-full h-full flex items-center justify-center select-none touch-none ${
          canInteractPiece || isLegalEmpty || isLegalCapture
            ? 'cursor-pointer'
            : 'cursor-default'
        }`}
        style={{ backgroundColor: baseBg }}
      >
        {/* Last Move Calm Highlight */}
        {(isLastMoveFrom || isLastMoveTo) && !isSelected && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundColor: isLastMoveTo
                ? 'rgba(245, 158, 11, 0.36)'
                : 'rgba(245, 158, 11, 0.24)',
            }}
          />
        )}

        {/* Selected Square Highlight */}
        {isSelected && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundColor: 'rgba(16, 185, 129, 0.42)',
              boxShadow: 'inset 0 0 0 2px rgba(16, 185, 129, 0.75)',
            }}
          />
        )}

        {/* Coach Hint Highlight */}
        {(isHintFrom || isHintTo) && (
          <div
            className="absolute inset-0 pointer-events-none animate-pulse"
            style={{
              backgroundColor: isHintTo
                ? 'rgba(56, 189, 248, 0.38)'
                : 'rgba(56, 189, 248, 0.24)',
              boxShadow: 'inset 0 0 0 2.5px rgba(56, 189, 248, 0.85)',
            }}
          />
        )}

        {/* King in Check Radial Alert */}
        {isKingInCheck && (
          <div
            className="absolute inset-0 pointer-events-none animate-pulse"
            style={{
              background:
                'radial-gradient(circle at center, rgba(239,68,68,0.88) 0%, rgba(220,38,38,0.55) 52%, rgba(220,38,38,0) 78%)',
            }}
          />
        )}

        {/* Drag Target Hover Ring */}
        {isDragHover && (isLegalEmpty || isLegalCapture) && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundColor: 'rgba(16, 185, 129, 0.28)',
              boxShadow: 'inset 0 0 0 3px rgba(255, 255, 255, 0.85)',
            }}
          />
        )}

        {/* Algebraic Rank Coordinate (Top-Left) */}
        {showRankCoord && (
          <span
            className="absolute top-0.5 left-1 text-[10px] sm:text-[11px] font-bold leading-none pointer-events-none opacity-85"
            style={{ color: coordColor }}
          >
            {showRankCoord}
          </span>
        )}

        {/* Algebraic File Coordinate (Bottom-Right) */}
        {showFileCoord && (
          <span
            className="absolute bottom-0.5 right-1 text-[10px] sm:text-[11px] font-bold leading-none pointer-events-none opacity-85"
            style={{ color: coordColor }}
          >
            {showFileCoord}
          </span>
        )}

        {/* Legal Move Dot (Empty Square) */}
        {isLegalEmpty && (
          <div
            className={`rounded-full pointer-events-none transition-transform duration-150 ${
              isDragHover ? 'w-[36%] h-[36%] scale-110' : 'w-[28%] h-[28%]'
            }`}
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.34)',
              boxShadow: '0 0 0 1.5px rgba(255,255,255,0.22)',
            }}
          />
        )}

        {/* Piece SVG with Framer Motion Lift & Arrival */}
        {piece && (
          <motion.div
            key={`${piece.color}-${piece.type}-${square}`}
            initial={{ scale: isLastMoveTo ? 0.88 : 1 }}
            animate={{
              scale: isSelected && !isDragOrigin ? 1.08 : 1,
              y: isSelected && !isDragOrigin ? -2 : 0,
              opacity: isDragOrigin ? 0.22 : 1,
            }}
            transition={{ type: 'spring', stiffness: 460, damping: 28 }}
            className="w-[86%] h-[86%] z-10 flex items-center justify-center pointer-events-none"
          >
            <Piece
              type={piece.type}
              color={piece.color}
              isPickedUp={isSelected && !isDragOrigin}
            />
          </motion.div>
        )}

        {/* Legal Capture Ring Overlay */}
        {isLegalCapture && (
          <div
            className="absolute inset-[5%] rounded-full pointer-events-none z-20"
            style={{
              border: '4px solid rgba(15, 23, 42, 0.38)',
              boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,0.35)',
            }}
          />
        )}
      </div>
    );
  }
);

Square.displayName = 'Square';
