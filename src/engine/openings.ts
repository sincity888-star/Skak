// ChessGenius Pro Opening Recognition & Multi-Style Opening Books
// Displays live ECO code + Danish opening names on the computer LCD display,
// and lets the AI pick characteristic moves from selectable opening books!

export type OpeningBookId = 'classic' | 'aggressive' | 'solid' | 'broad' | 'none';

export interface OpeningInfo {
  eco: string;
  nameDa: string;
  moves: string; // space-separated SAN sequence prefix
}

export const OPENING_BOOKS_META: Record<
  OpeningBookId,
  { label: string; description: string }
> = {
  classic: {
    label: 'Turneringsbog (Master)',
    description: 'Klassiske stormester-åbninger som Spansk, Siciliansk, Dronninggambit og Italiensk.',
  },
  aggressive: {
    label: 'Gambit & Angreb',
    description: 'Skarpe og taktiske åbninger som Kongegambit, Siciliansk Drage, Skotsk og Benoni.',
  },
  solid: {
    label: 'Solid & Positionel',
    description: 'Trygge, strukturelle systemer som Caro-Kann, London-systemet, Slavisk og Engelsk.',
  },
  broad: {
    label: 'Varieret Klubbog',
    description: 'Bred vifte af overraskende og klassiske åbninger for maksimal variation.',
  },
  none: {
    label: 'Ingen åbningsbog',
    description: 'Stockfish beregner selv fra træk 1 uden foruddefineret åbningsbog.',
  },
};

// Ordered from general to specific; we match the LONGEST matching move prefix!
export const ECO_OPENINGS: OpeningInfo[] = [
  // Open Games (1. e4 e5)
  { eco: 'B00', nameDa: 'Kongebonde-åbning', moves: 'e4' },
  { eco: 'C20', nameDa: 'Åbent spil', moves: 'e4 e5' },
  { eco: 'C23', nameDa: 'Løberspil', moves: 'e4 e5 Bc4' },
  { eco: 'C24', nameDa: 'Løberspil: Berlin-forsvaret', moves: 'e4 e5 Bc4 Nf6' },
  { eco: 'C25', nameDa: 'Wienerparti', moves: 'e4 e5 Nc3' },
  { eco: 'C26', nameDa: 'Wienerparti: Falkbeer-varianten', moves: 'e4 e5 Nc3 Nf6' },
  { eco: 'C29', nameDa: 'Wienergambit', moves: 'e4 e5 Nc3 Nf6 f4' },
  { eco: 'C30', nameDa: 'Kongegambit', moves: 'e4 e5 f4' },
  { eco: 'C33', nameDa: 'Modtaget Kongegambit', moves: 'e4 e5 f4 exf4' },
  { eco: 'C36', nameDa: 'Kongegambit: Moderne forsvar', moves: 'e4 e5 f4 exf4 Nf3 d5' },
  { eco: 'C31', nameDa: 'Kongegambit: Falkbeer-modgambit', moves: 'e4 e5 f4 d5' },
  { eco: 'C40', nameDa: 'Kongespringer-åbning', moves: 'e4 e5 Nf3' },
  { eco: 'C41', nameDa: 'Philidors forsvar', moves: 'e4 e5 Nf3 d6' },
  { eco: 'C42', nameDa: 'Russisk forsvar (Petrov)', moves: 'e4 e5 Nf3 Nf6' },
  { eco: 'C44', nameDa: 'Skotsk åbning', moves: 'e4 e5 Nf3 Nc6 d4' },
  { eco: 'C45', nameDa: 'Skotsk parti: Hovedvariant', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4' },
  { eco: 'C44', nameDa: 'Skotsk gambit', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Bc4' },
  { eco: 'C46', nameDa: 'Trespringerspil', moves: 'e4 e5 Nf3 Nc6 Nc3' },
  { eco: 'C47', nameDa: 'Firspringerspil', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6' },
  { eco: 'C48', nameDa: 'Firspringerspil: Spansk variant', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5' },
  { eco: 'C50', nameDa: 'Italiensk parti', moves: 'e4 e5 Nf3 Nc6 Bc4' },
  { eco: 'C50', nameDa: 'Giuoco Piano', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5' },
  { eco: 'C51', nameDa: 'Evans-gambit', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4' },
  { eco: 'C53', nameDa: 'Italiensk: Klassisk centrum', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3' },
  { eco: 'C54', nameDa: 'Giuoco Pianissimo', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3' },
  { eco: 'C55', nameDa: 'Tospringerforsvaret', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6' },
  { eco: 'C57', nameDa: 'Tospringerforsvaret: Fried Liver-optakt', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5' },
  { eco: 'C60', nameDa: 'Spansk åbning (Ruy Lopez)', moves: 'e4 e5 Nf3 Nc6 Bb5' },
  { eco: 'C65', nameDa: 'Spansk: Berlin-forsvaret', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6' },
  { eco: 'C68', nameDa: 'Spansk: Afbytningsvarianten', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6' },
  { eco: 'C70', nameDa: 'Spansk: Morphy-forsvaret', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4' },
  { eco: 'C78', nameDa: 'Spansk: Hovedvariant', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O' },
  { eco: 'C89', nameDa: 'Spansk: Marshall-angrebet', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5' },

  // Semi-Open Games (1. e4 ...)
  { eco: 'B01', nameDa: 'Skandinavisk forsvar', moves: 'e4 d5' },
  { eco: 'B01', nameDa: 'Skandinavisk: Hovedvariant', moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5' },
  { eco: 'B01', nameDa: 'Skandinavisk: Moderne variant', moves: 'e4 d5 exd5 Nf6' },
  { eco: 'B02', nameDa: 'Alekhines forsvar', moves: 'e4 Nf6' },
  { eco: 'B06', nameDa: 'Moderne forsvar', moves: 'e4 g6' },
  { eco: 'B07', nameDa: 'Pircs forsvar', moves: 'e4 d6 d4 Nf6 Nc3 g6' },
  { eco: 'B10', nameDa: 'Caro-Kann forsvar', moves: 'e4 c6' },
  { eco: 'B12', nameDa: 'Caro-Kann: Fremrykningsvarianten', moves: 'e4 c6 d4 d5 e5' },
  { eco: 'B13', nameDa: 'Caro-Kann: Afbytningsvarianten', moves: 'e4 c6 d4 d5 exd5 cxd5' },
  { eco: 'B18', nameDa: 'Caro-Kann: Klassisk variant', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5' },
  { eco: 'C00', nameDa: 'Fransk forsvar', moves: 'e4 e6' },
  { eco: 'C01', nameDa: 'Fransk: Afbytningsvarianten', moves: 'e4 e6 d4 d5 exd5 exd5' },
  { eco: 'C02', nameDa: 'Fransk: Fremrykningsvarianten', moves: 'e4 e6 d4 d5 e5' },
  { eco: 'C03', nameDa: 'Fransk: Tarrasch-varianten', moves: 'e4 e6 d4 d5 Nd2' },
  { eco: 'C11', nameDa: 'Fransk: Klassisk variant', moves: 'e4 e6 d4 d5 Nc3 Nf6' },
  { eco: 'C15', nameDa: 'Fransk: Winawer-varianten', moves: 'e4 e6 d4 d5 Nc3 Bb4' },
  { eco: 'B20', nameDa: 'Siciliansk forsvar', moves: 'e4 c5' },
  { eco: 'B21', nameDa: 'Siciliansk: Smith-Morra gambit', moves: 'e4 c5 d4 cxd4 c3' },
  { eco: 'B22', nameDa: 'Siciliansk: Alapin-varianten', moves: 'e4 c5 c3' },
  { eco: 'B23', nameDa: 'Lukket Siciliansk', moves: 'e4 c5 Nc3' },
  { eco: 'B30', nameDa: 'Siciliansk: Rossolimo-optakt', moves: 'e4 c5 Nf3 Nc6 Bb5' },
  { eco: 'B33', nameDa: 'Siciliansk: Sveshnikov-varianten', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5' },
  { eco: 'B35', nameDa: 'Siciliansk: Accelereret Drage', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6' },
  { eco: 'B40', nameDa: 'Siciliansk: Kan / Paulsen', moves: 'e4 c5 Nf3 e6 d4 cxd4 Nxd4' },
  { eco: 'B50', nameDa: 'Siciliansk: Moderne 2...d6', moves: 'e4 c5 Nf3 d6' },
  { eco: 'B70', nameDa: 'Siciliansk: Dragevarianten', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6' },
  { eco: 'B80', nameDa: 'Siciliansk: Scheveningen', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6' },
  { eco: 'B90', nameDa: 'Siciliansk: Najdorf-varianten', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6' },

  // Queen's Pawn & Closed Games (1. d4)
  { eco: 'A40', nameDa: 'Dronningbonde-åbning', moves: 'd4' },
  { eco: 'D00', nameDa: 'Dronningbonde-spil', moves: 'd4 d5' },
  { eco: 'D00', nameDa: 'Blackmar-Diemer gambit', moves: 'd4 d5 e4 dxe4 Nc3' },
  { eco: 'D02', nameDa: 'London-systemet', moves: 'd4 d5 Nf3 Nf6 Bf4' },
  { eco: 'A48', nameDa: 'London-systemet (Kongeindisk opstilling)', moves: 'd4 Nf6 Bf4' },
  { eco: 'D02', nameDa: 'London-systemet (2. Bf4)', moves: 'd4 d5 Bf4' },
  { eco: 'D06', nameDa: 'Dronninggambit', moves: 'd4 d5 c4' },
  { eco: 'D10', nameDa: 'Slavisk forsvar', moves: 'd4 d5 c4 c6' },
  { eco: 'D15', nameDa: 'Slavisk: Hovedvariant', moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3' },
  { eco: 'D20', nameDa: 'Modtaget Dronninggambit', moves: 'd4 d5 c4 dxc4' },
  { eco: 'D30', nameDa: 'Afslået Dronninggambit', moves: 'd4 d5 c4 e6' },
  { eco: 'D35', nameDa: 'Dronninggambit: Afbytningsvarianten', moves: 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5' },
  { eco: 'D37', nameDa: 'Afslået Dronninggambit: Klassisk', moves: 'd4 d5 c4 e6 Nc3 Nf6 Nf3' },
  { eco: 'D43', nameDa: 'Semi-Slavisk forsvar', moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6' },
  { eco: 'E00', nameDa: 'Catalansk åbning', moves: 'd4 Nf6 c4 e6 g3' },
  { eco: 'A45', nameDa: 'Indisk forsvar', moves: 'd4 Nf6' },
  { eco: 'A57', nameDa: 'Benko-gambit', moves: 'd4 Nf6 c4 c5 d5 b5' },
  { eco: 'A60', nameDa: 'Moderne Benoni', moves: 'd4 Nf6 c4 c5 d5 e6' },
  { eco: 'D80', nameDa: 'Grünfeld-Indisk forsvar', moves: 'd4 Nf6 c4 g6 Nc3 d5' },
  { eco: 'E12', nameDa: 'Dronningindisk forsvar', moves: 'd4 Nf6 c4 e6 Nf3 b6' },
  { eco: 'E20', nameDa: 'Nimzo-Indisk forsvar', moves: 'd4 Nf6 c4 e6 Nc3 Bb4' },
  { eco: 'E60', nameDa: 'Kongeindisk forsvar', moves: 'd4 Nf6 c4 g6' },
  { eco: 'E90', nameDa: 'Kongeindisk: Klassisk hovedvariant', moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O' },
  { eco: 'A80', nameDa: 'Hollandsk forsvar', moves: 'd4 f5' },

  // Flank Openings
  { eco: 'A10', nameDa: 'Engelsk åbning', moves: 'c4' },
  { eco: 'A20', nameDa: 'Engelsk: Omvendt Siciliansk', moves: 'c4 e5' },
  { eco: 'A30', nameDa: 'Engelsk: Symmetrisk variant', moves: 'c4 c5' },
  { eco: 'A04', nameDa: 'Rétis åbning', moves: 'Nf3' },
  { eco: 'A07', nameDa: 'Kongeindisk i forhånd (KIA)', moves: 'Nf3 d5 g3' },
  { eco: 'A02', nameDa: 'Birds åbning', moves: 'f4' },
  { eco: 'A01', nameDa: 'Larsens åbning (Nimzowitsch-Larsen)', moves: 'b3' },
];

export function detectOpening(moveHistorySan: string[]): { eco: string; nameDa: string } | null {
  if (moveHistorySan.length === 0) return null;
  const historyStr = moveHistorySan.join(' ');
  let bestMatch: OpeningInfo | null = null;

  for (const item of ECO_OPENINGS) {
    if (
      historyStr === item.moves ||
      historyStr.startsWith(item.moves + ' ')
    ) {
      if (!bestMatch || item.moves.length > bestMatch.moves.length) {
        bestMatch = item;
      }
    }
  }

  return bestMatch ? { eco: bestMatch.eco, nameDa: bestMatch.nameDa } : null;
}

// Curated opening book lines (SAN sequences) per book style so the AI plays rich, thematic openings
const BOOK_LINES: Record<Exclude<OpeningBookId, 'none'>, string[][]> = {
  classic: [
    ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'],
    ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6'],
    ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
    ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6', 'Bg5', 'Be7'],
    ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Nf3', 'Be7', 'Bf4', 'O-O'],
    ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4', 'e3', 'O-O'],
    ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O'],
    ['c4', 'e5', 'Nc3', 'Nf6', 'Nf3', 'Nc6', 'g3', 'Bb4'],
  ],
  aggressive: [
    ['e4', 'e5', 'f4', 'exf4', 'Nf3', 'g5', 'Bc4', 'Bg7'],
    ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Bc5', 'Be3', 'Qf6'],
    ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Na5'],
    ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6', 'Be3', 'Bg7'],
    ['e4', 'd5', 'exd5', 'Nf6', 'd4', 'Nxd5', 'c4', 'Nb6'],
    ['d4', 'Nf6', 'c4', 'c5', 'd5', 'e6', 'Nc3', 'exd5', 'cxd5', 'd6'],
    ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5', 'cxd5', 'Nxd5', 'e4', 'Nxc3'],
    ['d4', 'f5', 'g3', 'Nf6', 'Bg2', 'g6', 'Nf3', 'Bg7'],
  ],
  solid: [
    ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5', 'Ng3', 'Bg6'],
    ['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5', 'Nf3', 'e6'],
    ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'd6', 'Nf3', 'Nxe4', 'd4', 'd5'],
    ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6', 'O-O', 'Nxe4'],
    ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4', 'e6', 'e3', 'c5', 'c3', 'Nc6'],
    ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'dxc4', 'a4', 'Bf5'],
    ['c4', 'c5', 'Nc3', 'Nc6', 'g3', 'g6', 'Bg2', 'Bg7'],
    ['Nf3', 'd5', 'g3', 'Nf6', 'Bg2', 'c6', 'O-O', 'Bf5'],
  ],
  broad: [
    ['e4', 'e5', 'Nc3', 'Nf6', 'Bc4', 'Nc6'],
    ['e4', 'c5', 'c3', 'Nf6', 'e5', 'Nd5', 'd4', 'cxd4'],
    ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'd4', 'Nf6'],
    ['e4', 'Nf6', 'e5', 'Nd5', 'd4', 'd6', 'Nf3', 'Bg4'],
    ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3', 'Nc6'],
    ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2', 'Be7', 'Nf3', 'O-O'],
    ['b3', 'e5', 'Bb2', 'Nc6', 'e3', 'Nf6'],
    ['c4', 'e5', 'g3', 'Nf6', 'Bg2', 'd5', 'cxd5', 'Nxd5'],
  ],
};

// Pick a candidate SAN move from the selected opening book if the current game history matches
export function pickBookMoveSan(
  bookId: OpeningBookId,
  moveHistorySan: string[],
  legalMovesSan: string[]
): string | null {
  if (bookId === 'none') return null;
  if (moveHistorySan.length >= 12) return null;

  const lines = BOOK_LINES[bookId];
  const candidates: string[] = [];

  for (const line of lines) {
    if (line.length <= moveHistorySan.length) continue;
    let matches = true;
    for (let i = 0; i < moveHistorySan.length; i++) {
      if (line[i] !== moveHistorySan[i]) {
        matches = false;
        break;
      }
    }
    if (matches) {
      const nextSan = line[moveHistorySan.length];
      if (legalMovesSan.includes(nextSan)) {
        candidates.push(nextSan);
      }
    }
  }

  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
