import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Color, Move, PieceSymbol, Square as ChessSquare } from 'chess.js';
import { soundEngine } from '../audio/soundEngine';
import { BOARD_THEMES, type BoardThemeId, type HintData, type MoveRecord } from '../types/chess';
import { Piece } from './Piece';
import { PromotionModal } from './PromotionModal';
import { Square } from './Square';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

interface DragState {
  originSquare: ChessSquare;
  piece: { type: PieceSymbol; color: Color };
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  squareSize: number;
  isDragging: boolean;
  isTouch: boolean;
  hoverSquare: ChessSquare | null;
}

interface BoardProps {
  board: ({ square: ChessSquare; type: PieceSymbol; color: Color } | null)[][];
  turn: Color;
  mode: 'ai' | 'pass';
  playerColor: Color;
  boardTheme: BoardThemeId;
  boardFlipped: boolean;
  showLegalMoves: boolean;
  selectedSquare: ChessSquare | null;
  setSelectedSquare: (sq: ChessSquare | null) => void;
  legalMovesForSelected: Move[];
  lastMove: MoveRecord | null;
  kingInCheckSquare: ChessSquare | null;
  hintData: HintData | null;
  pendingPromotion: { from: ChessSquare; to: ChessSquare; color: Color } | null;
  isInteractive: boolean;
  evalCpWhite: number | null;
  mateWhite: number | null;
  onSquareClick: (sq: ChessSquare) => void;
  onExecuteMove: (from: ChessSquare, to: ChessSquare) => Promise<boolean>;
  onCompletePromotion: (piece: PieceSymbol) => void;
  onCancelPromotion: () => void;
}

export const Board: React.FC<BoardProps> = ({
  board,
  turn,
  mode,
  playerColor,
  boardTheme,
  boardFlipped,
  showLegalMoves,
  selectedSquare,
  setSelectedSquare,
  legalMovesForSelected,
  lastMove,
  kingInCheckSquare,
  hintData,
  pendingPromotion,
  isInteractive,
  evalCpWhite,
  mateWhite,
  onSquareClick,
  onExecuteMove,
  onCompletePromotion,
  onCancelPromotion,
}) => {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);

  const theme = BOARD_THEMES[boardTheme];

  const legalTargetMap = useMemo(() => {
    const map = new Map<ChessSquare, { isCapture: boolean }>();
    for (const m of legalMovesForSelected) {
      map.set(m.to, { isCapture: Boolean(m.captured) });
    }
    return map;
  }, [legalMovesForSelected]);

  // Convert client (x, y) coordinates into an algebraic board square
  const getSquareFromPoint = useCallback(
    (clientX: number, clientY: number): ChessSquare | null => {
      const el = boardRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      const relX = (clientX - rect.left) / rect.width;
      const relY = (clientY - rect.top) / rect.height;
      const visualCol = Math.min(7, Math.max(0, Math.floor(relX * 8)));
      const visualRow = Math.min(7, Math.max(0, Math.floor(relY * 8)));

      const fileIndex = boardFlipped ? 7 - visualCol : visualCol;
      const rankIndex = boardFlipped ? 7 - visualRow : visualRow;
      return `${FILES[fileIndex]}${RANKS[rankIndex]}` as ChessSquare;
    },
    [boardFlipped]
  );

  // Pointer down handler on any square
  const handlePointerDownSquare = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, sq: ChessSquare) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (!isInteractive) return;

      const fileIdx = FILES.indexOf(sq[0] as (typeof FILES)[number]);
      const rankIdx = RANKS.indexOf(sq[1] as (typeof RANKS)[number]);
      const cellPiece = board[rankIdx]?.[fileIdx] ?? null;

      const canPickUp =
        cellPiece !== null &&
        cellPiece.color === turn &&
        (mode === 'pass' || cellPiece.color === playerColor);

      if (canPickUp && cellPiece) {
        // If clicking a different own piece, select it right away so legal moves appear during drag!
        if (selectedSquare !== sq) {
          soundEngine.playPickup();
          setSelectedSquare(sq);
        }
        const sqSize = boardRef.current ? boardRef.current.clientWidth / 8 : 64;
        setDragState({
          originSquare: sq,
          piece: { type: cellPiece.type, color: cellPiece.color },
          startX: e.clientX,
          startY: e.clientY,
          currentX: e.clientX,
          currentY: e.clientY,
          squareSize: sqSize,
          isDragging: false,
          isTouch: e.pointerType === 'touch',
          hoverSquare: sq,
        });
      } else {
        // Clicking empty or enemy square (e.g. click-to-move destination)
        onSquareClick(sq);
      }
    },
    [isInteractive, board, turn, mode, playerColor, selectedSquare, setSelectedSquare, onSquareClick]
  );

  // Global pointer move & pointer up listeners during an active press/drag
  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      const dist = Math.hypot(dx, dy);
      const nowDragging = dragState.isDragging || dist > 5;
      const hoverSq = nowDragging ? getSquareFromPoint(e.clientX, e.clientY) : dragState.originSquare;

      setDragState((prev) =>
        prev
          ? {
              ...prev,
              currentX: e.clientX,
              currentY: e.clientY,
              isDragging: nowDragging,
              hoverSquare: hoverSq,
            }
          : null
      );
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (dragState.isDragging) {
        const dropSq = getSquareFromPoint(e.clientX, e.clientY);
        if (dropSq && dropSq !== dragState.originSquare) {
          onExecuteMove(dragState.originSquare, dropSq);
        }
      }
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dragState, getSquareFromPoint, onExecuteMove]);

  // Compute SVG arrow coordinates for Coach Hint (`hintData`)
  const hintArrowCoords = useMemo(() => {
    if (!hintData || hintData.onlyOrigin) return null;
    const fromFile = FILES.indexOf(hintData.from[0] as (typeof FILES)[number]);
    const fromRank = RANKS.indexOf(hintData.from[1] as (typeof RANKS)[number]);
    const toFile = FILES.indexOf(hintData.to[0] as (typeof FILES)[number]);
    const toRank = RANKS.indexOf(hintData.to[1] as (typeof RANKS)[number]);

    const x1 = ((boardFlipped ? 7 - fromFile : fromFile) + 0.5) * 12.5;
    const y1 = ((boardFlipped ? 7 - fromRank : fromRank) + 0.5) * 12.5;
    const x2 = ((boardFlipped ? 7 - toFile : toFile) + 0.5) * 12.5;
    const y2 = ((boardFlipped ? 7 - toRank : toRank) + 0.5) * 12.5;

    // Shorten tip slightly so arrowhead lands right at center cleanly
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const tipX = x2 - Math.cos(angle) * 2.2;
    const tipY = y2 - Math.sin(angle) * 2.2;

    return { x1, y1, tipX, tipY };
  }, [hintData, boardFlipped]);

  // Calculate White % for vertical evaluation bar (clamped 5% .. 95%)
  const whiteEvalPercent = useMemo(() => {
    if (mateWhite !== null) {
      if (mateWhite > 0) return 96;
      if (mateWhite < 0) return 4;
    }
    const cp = evalCpWhite ?? 0;
    // Smooth sigmoid mapping centipawns -> percentage
    const pct = 50 + 50 * (2 / (1 + Math.exp(-0.0038 * cp)) - 1);
    return Math.max(5, Math.min(95, pct));
  }, [evalCpWhite, mateWhite]);

  const visualRows = boardFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const visualCols = boardFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const squarePixelSize = dragState ? dragState.squareSize : 64;

  return (
    <div className="relative flex items-stretch gap-1.5 sm:gap-2 select-none">
      {/* Slim Live Evaluation Bar */}
      <div
        title="Stillingsvurdering"
        className={`w-2.5 sm:w-3 rounded-full overflow-hidden border border-slate-700/80 bg-zinc-900 flex ${
          boardFlipped ? 'flex-col' : 'flex-col-reverse'
        } shadow-inner shrink-0`}
      >
        <div
          className="w-full bg-slate-100 transition-all duration-500 ease-out"
          style={{ height: `${whiteEvalPercent}%` }}
        />
      </div>

      {/* Main Board Frame */}
      <div
        className="relative rounded-xl p-1.5 sm:p-2.5 shadow-2xl border border-slate-700/70"
        style={{
          backgroundColor: theme.border,
          boxShadow:
            '0 22px 48px -12px rgba(0, 0, 0, 0.75), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
        }}
      >
        <div
          ref={boardRef}
          className="relative grid grid-cols-8 grid-rows-8 rounded-md overflow-hidden aspect-square w-full h-full ring-1 ring-black/40"
        >
          {visualRows.map((rIdx, vRow) =>
            visualCols.map((cIdx, vCol) => {
              const sq = `${FILES[cIdx]}${RANKS[rIdx]}` as ChessSquare;
              const isLight = (rIdx + cIdx) % 2 === 0;
              const cell = board[rIdx][cIdx];
              const legalInfo = showLegalMoves ? legalTargetMap.get(sq) : undefined;

              const canInteractPiece =
                isInteractive &&
                cell !== null &&
                cell.color === turn &&
                (mode === 'pass' || cell.color === playerColor);

              return (
                <Square
                  key={sq}
                  square={sq}
                  isLight={isLight}
                  lightColor={theme.lightSquare}
                  darkColor={theme.darkSquare}
                  coordColor={isLight ? theme.coordLight : theme.coordDark}
                  showRankCoord={vCol === 0 ? RANKS[rIdx] : undefined}
                  showFileCoord={vRow === 7 ? FILES[cIdx] : undefined}
                  piece={cell ? { type: cell.type, color: cell.color } : null}
                  isSelected={selectedSquare === sq}
                  isLastMoveFrom={lastMove?.from === sq}
                  isLastMoveTo={lastMove?.to === sq}
                  isLegalEmpty={Boolean(legalInfo && !legalInfo.isCapture && !cell)}
                  isLegalCapture={Boolean(legalInfo && (legalInfo.isCapture || cell))}
                  isKingInCheck={kingInCheckSquare === sq}
                  isHintFrom={hintData?.from === sq}
                  isHintTo={!hintData?.onlyOrigin && hintData?.to === sq}
                  isDragOrigin={Boolean(
                    dragState?.isDragging && dragState.originSquare === sq
                  )}
                  isDragHover={Boolean(
                    dragState?.isDragging && dragState.hoverSquare === sq
                  )}
                  canInteractPiece={canInteractPiece}
                  onPointerDownSquare={handlePointerDownSquare}
                />
              );
            })
          )}

          {/* Coach Hint Directional Arrow SVG Overlay */}
          {hintArrowCoords && (
            <svg
              viewBox="0 0 100 100"
              className="absolute inset-0 w-full h-full pointer-events-none z-20"
            >
              <defs>
                <marker
                  id="coach-arrowhead"
                  markerWidth="4.5"
                  markerHeight="4.5"
                  refX="2.4"
                  refY="2.25"
                  orient="auto"
                >
                  <polygon points="0 0, 4.5 2.25, 0 4.5" fill="rgba(14, 165, 233, 0.92)" />
                </marker>
              </defs>
              <line
                x1={hintArrowCoords.x1}
                y1={hintArrowCoords.y1}
                x2={hintArrowCoords.tipX}
                y2={hintArrowCoords.tipY}
                stroke="rgba(14, 165, 233, 0.88)"
                strokeWidth="2.1"
                strokeLinecap="round"
                markerEnd="url(#coach-arrowhead)"
              />
            </svg>
          )}

          {/* Pawn Promotion Modal Overlay */}
          {pendingPromotion && (
            <PromotionModal
              color={pendingPromotion.color}
              onSelect={onCompletePromotion}
              onCancel={onCancelPromotion}
            />
          )}
        </div>
      </div>

      {/* Floating Lifted Piece While Dragging (Mouse & Touch) */}
      {dragState && dragState.isDragging && (
        <div
          className="fixed pointer-events-none z-50"
          style={{
            width: squarePixelSize * 1.14,
            height: squarePixelSize * 1.14,
            left: dragState.currentX - (squarePixelSize * 1.14) / 2,
            top:
              dragState.currentY -
              (squarePixelSize * 1.14) / 2 -
              (dragState.isTouch ? squarePixelSize * 0.42 : 0),
          }}
        >
          <Piece
            type={dragState.piece.type}
            color={dragState.piece.color}
            isPickedUp={true}
          />
        </div>
      )}
    </div>
  );
};
