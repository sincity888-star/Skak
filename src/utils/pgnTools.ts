import { Chess } from 'chess.js';
import type { Color } from 'chess.js';
import type { GameEndStatus, MoveRecord } from '../types/chess';

const DEFAULT_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function buildRichPgn(params: {
  initialFen?: string;
  moveHistory: MoveRecord[];
  whiteName: string;
  blackName: string;
  status: GameEndStatus;
  winner: Color | null;
  eco?: string;
  openingName?: string;
  timeControlLabel?: string;
}): string {
  const {
    initialFen = DEFAULT_START_FEN,
    moveHistory,
    whiteName,
    blackName,
    status,
    winner,
    eco,
    openingName,
    timeControlLabel,
  } = params;

  const now = new Date();
  const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(
    now.getDate()
  ).padStart(2, '0')}`;

  let resultTag = '*';
  if (status !== 'playing') {
    if (winner === 'w') resultTag = '1-0';
    else if (winner === 'b') resultTag = '0-1';
    else resultTag = '1/2-1/2';
  }

  const headers: string[] = [
    `[Event "ChessGenius Pro Parti"]`,
    `[Site "ChessGenius Pro Web"]`,
    `[Date "${dateStr}"]`,
    `[White "${whiteName.replace(/"/g, "'")}"]`,
    `[Black "${blackName.replace(/"/g, "'")}"]`,
    `[Result "${resultTag}"]`,
  ];

  if (eco) headers.push(`[ECO "${eco}"]`);
  if (openingName) headers.push(`[Opening "${openingName.replace(/"/g, "'")}"]`);
  if (timeControlLabel) headers.push(`[TimeControl "${timeControlLabel}"]`);
  if (initialFen !== DEFAULT_START_FEN) {
    headers.push(`[SetUp "1"]`);
    headers.push(`[FEN "${initialFen}"]`);
  }

  // Format move text cleanly in standard SAN
  const moveTokens: string[] = [];
  for (let i = 0; i < moveHistory.length; i += 2) {
    const moveNum = Math.floor(i / 2) + 1;
    const wMove = moveHistory[i];
    const bMove = moveHistory[i + 1];
    if (wMove && bMove) {
      moveTokens.push(`${moveNum}. ${wMove.san} ${bMove.san}`);
    } else if (wMove) {
      moveTokens.push(`${moveNum}. ${wMove.san}`);
    }
  }

  const movesBody =
    moveTokens.length > 0 ? `${moveTokens.join(' ')} ${resultTag}` : resultTag;

  return `${headers.join('\n')}\n\n${movesBody}\n`;
}

export function downloadPgnFile(pgnContent: string, filenamePrefix: string = 'chessgenius-parti'): void {
  const blob = new Blob([pgnContent], { type: 'application/x-chess-pgn;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const datePart = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `${filenamePrefix}-${datePart}.pgn`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface ImportedGameData {
  initialFen: string;
  finalFen: string;
  moveHistory: MoveRecord[];
  headers: Record<string, string>;
}

/**
 * Parses either a raw FEN position OR a full PGN string (including comments, headers, variations).
 */
export function parsePgnOrFen(rawInput: string): ImportedGameData {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Indsæt venligst en PGN-tekst eller en FEN-stilling.');
  }

  // 1. Check if input is a single-line FEN string (6 space-separated fields with slashes in field 1)
  const singleLine = !trimmed.includes('\n') && trimmed.split(/\s+/).length >= 4 && trimmed.includes('/');
  if (singleLine && !trimmed.startsWith('1.')) {
    try {
      const fenChess = new Chess(trimmed);
      return {
        initialFen: fenChess.fen(),
        finalFen: fenChess.fen(),
        moveHistory: [],
        headers: {},
      };
    } catch {
      // Fall through to PGN parser
    }
  }

  // 2. Parse as PGN using chess.js
  const pgnChess = new Chess();
  pgnChess.loadPgn(trimmed);

  const rawHeaders = pgnChess.getHeaders();
  const initialFen = rawHeaders.FEN || DEFAULT_START_FEN;
  const verboseMoves = pgnChess.history({ verbose: true });

  const replayChess = new Chess(initialFen);
  const records: MoveRecord[] = [];

  verboseMoves.forEach((m, index) => {
    const res = replayChess.move({
      from: m.from,
      to: m.to,
      promotion: m.promotion,
    });
    if (res) {
      const ply = index + 1;
      records.push({
        ply,
        moveNumber: Math.ceil(ply / 2),
        color: res.color,
        san: res.san,
        lan: `${res.from}${res.to}${res.promotion ?? ''}`,
        from: res.from,
        to: res.to,
        captured: res.captured,
        promotion: res.promotion,
        fenAfter: replayChess.fen(),
      });
    }
  });

  return {
    initialFen,
    finalFen: replayChess.fen(),
    moveHistory: records,
    headers: rawHeaders,
  };
}
