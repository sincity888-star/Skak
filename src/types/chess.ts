import type { Color, PieceSymbol, Square } from 'chess.js';
import type { OpeningBookId } from '../engine/openings';

export type GameMode = 'ai' | 'pass' | 'online' | 'puzzle';

export type PlayStyle = 'balanced' | 'aggressive' | 'positional' | 'human';

export type BoardThemeId = 'walnut' | 'slate' | 'emerald';

export type PlayerColorChoice = 'w' | 'b' | 'random';

export interface TimeControlPreset {
  id: string;
  labelDa: string;
  category: 'none' | 'bullet' | 'blitz' | 'rapid' | 'classical';
  initialSeconds: number; // 0 = untimed
  incrementSeconds: number;
}

export const TIME_CONTROL_PRESETS: TimeControlPreset[] = [
  { id: 'none', labelDa: 'Uden ur', category: 'none', initialSeconds: 0, incrementSeconds: 0 },
  { id: '1+0', labelDa: '1 min (Bullet)', category: 'bullet', initialSeconds: 60, incrementSeconds: 0 },
  { id: '2+1', labelDa: '2 + 1 (Bullet)', category: 'bullet', initialSeconds: 120, incrementSeconds: 1 },
  { id: '3+0', labelDa: '3 min (Blitz)', category: 'blitz', initialSeconds: 180, incrementSeconds: 0 },
  { id: '3+2', labelDa: '3 + 2 (Blitz)', category: 'blitz', initialSeconds: 180, incrementSeconds: 2 },
  { id: '5+0', labelDa: '5 min (Blitz)', category: 'blitz', initialSeconds: 300, incrementSeconds: 0 },
  { id: '5+3', labelDa: '5 + 3 (Blitz)', category: 'blitz', initialSeconds: 300, incrementSeconds: 3 },
  { id: '10+0', labelDa: '10 min (Hurtig)', category: 'rapid', initialSeconds: 600, incrementSeconds: 0 },
  { id: '15+10', labelDa: '15 + 10 (Hurtig)', category: 'rapid', initialSeconds: 900, incrementSeconds: 10 },
  { id: '30+0', labelDa: '30 min (Klassisk)', category: 'classical', initialSeconds: 1800, incrementSeconds: 0 },
];

export interface DifficultyPreset {
  id: string;
  nameDa: string;
  elo: number;
  subtitle: string;
}

export const DIFFICULTY_PRESETS: DifficultyPreset[] = [
  { id: 'novice', nameDa: 'Nybegynder', elo: 600, subtitle: 'Lær brikkerne at kende' },
  { id: 'easy', nameDa: 'Let', elo: 850, subtitle: 'Afslappet hyggespil' },
  { id: 'casual', nameDa: 'Øvet', elo: 1150, subtitle: 'God klub-opvarmning' },
  { id: 'medium', nameDa: 'Mellem', elo: 1450, subtitle: 'Solid klubspiller' },
  { id: 'strong', nameDa: 'Stærk', elo: 1750, subtitle: 'Erfaren turneringsspiller' },
  { id: 'expert', nameDa: 'Ekspert', elo: 2000, subtitle: 'Skarp taktisk mester' },
  { id: 'genius', nameDa: 'ChessGenius Pro', elo: 2200, subtitle: 'Fuld turneringsstyrke' },
];

export const PLAY_STYLES_META: Record<
  PlayStyle,
  { label: string; description: string }
> = {
  balanced: {
    label: 'Balanceret',
    description: 'Klassisk, objektiv skakcomputer-vurdering.',
  },
  aggressive: {
    label: 'Aggressiv',
    description: 'Søger initiativ, taktiske komplikationer og kongeangreb.',
  },
  positional: {
    label: 'Positionel',
    description: 'Prioriterer sund bondestruktur og sikker konge.',
  },
  human: {
    label: 'Menneskelig',
    description: 'Mere naturlig variation mellem jævnbyrdige træk.',
  },
};

export const BOARD_THEMES: Record<
  BoardThemeId,
  {
    label: string;
    lightSquare: string;
    darkSquare: string;
    coordLight: string;
    coordDark: string;
    border: string;
  }
> = {
  walnut: {
    label: 'Valnød & Sand',
    lightSquare: '#ead9b5',
    darkSquare: '#9e6b43',
    coordLight: '#7c5030',
    coordDark: '#ead9b5',
    border: '#3b2516',
  },
  slate: {
    label: 'Skifer & Elfenben',
    lightSquare: '#e2e8f0',
    darkSquare: '#475569',
    coordLight: '#334155',
    coordDark: '#cbd5e1',
    border: '#1e293b',
  },
  emerald: {
    label: 'Turnering & Creme',
    lightSquare: '#eeeed2',
    darkSquare: '#5b8451',
    coordLight: '#46683e',
    coordDark: '#eeeed2',
    border: '#1f331c',
  },
};

export interface MoveRecord {
  ply: number;
  moveNumber: number;
  color: Color;
  san: string;
  lan: string;
  from: Square;
  to: Square;
  captured?: PieceSymbol;
  promotion?: PieceSymbol;
  fenAfter: string;
}

export interface HintData {
  from: Square;
  to: Square;
  san: string;
  scoreCp: number | null;
  mateIn: number | null;
  messageDa: string;
  onlyOrigin?: boolean; // For step-1 puzzle hint (shows piece square only)
}

export interface BlunderWarningData {
  playedMoveSan: string;
  evalDropPawns: number;
  betterMove?: {
    from: Square;
    to: Square;
    san: string;
  };
  reasonDa: string;
}

export interface SavedGameSlot {
  slot: number; // 1..12
  savedAt: string;
  title: string;
  fen: string;
  pgn: string;
  initialFen?: string;
  moveHistory: MoveRecord[];
  mode: 'ai' | 'pass';
  playerColor: Color;
  elo: number;
  playStyle: PlayStyle;
  openingBook: OpeningBookId;
  timeControlId?: string;
  openingName?: string;
}

export interface GameConfig {
  mode: 'ai' | 'pass';
  playerColorChoice: PlayerColorChoice;
  elo: number;
  playStyle: PlayStyle;
  openingBook: OpeningBookId;
  timeControlId: string;
  initialFen?: string;
}

export type GameEndStatus =
  | 'playing'
  | 'checkmate'
  | 'stalemate'
  | 'draw_repetition'
  | 'draw_50move'
  | 'draw_insufficient'
  | 'draw_agreed'
  | 'timeout'
  | 'resigned'
  | 'draw';

export interface SerializableGameState {
  fen: string;
  pgn: string;
  turn: Color;
  moveHistory: MoveRecord[];
  status: GameEndStatus;
  winner: Color | null;
}

// --- Træningsopgaver (Puzzles) ---
export type PuzzleCategory = 'mate1' | 'mate2' | 'tactics' | 'endgame';

export interface PuzzleItem {
  id: string;
  titleDa: string;
  category: PuzzleCategory;
  motifDa: string;
  elo: number;
  fen: string;
  // Alternating UCI moves starting with the player's 1st move:
  // [playerMove1, opponentReply1, playerMove2, ...]
  solutionUci: string[];
  explanationDa: string;
}

export interface PuzzleProgress {
  rating: number;
  streak: number;
  bestStreak: number;
  solvedIds: string[];
}

// --- Firebase Online Multiplayer ---
export interface OnlineRoomDoc {
  roomCode: string;
  status: 'waiting' | 'playing' | 'finished';
  createdAt: number;
  updatedAt: number;
  hostId: string;
  hostName: string;
  guestId: string | null;
  guestName: string | null;
  whitePlayerId: string;
  blackPlayerId: string | null;
  allowCoach: boolean; // Fair Play (false) vs Venskabskamp/Læringsrum (true)
  timeControlId: string;
  initialSeconds: number;
  incrementSeconds: number;
  whiteTimeMs: number;
  blackTimeMs: number;
  lastMoveTimestamp: number | null;
  initialFen: string;
  fen: string;
  moveHistory: MoveRecord[];
  endReason: GameEndStatus;
  winner: Color | null;
  drawOfferBy: Color | null;
  rematchOfferBy: Color | null;
  hostLastSeen: number;
  guestLastSeen: number | null;
}
