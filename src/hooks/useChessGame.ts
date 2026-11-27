import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { soundEngine } from '../audio/soundEngine';
import { CHESS_PUZZLES } from '../data/puzzles';
import { detectOpening, type OpeningBookId } from '../engine/openings';
import {
  buildDanishCoachExplanation,
  stockfishEngine,
} from '../engine/stockfishEngine';
import {
  claimOnlineTimeoutVictory,
  createOnlineRoom,
  getLocalPlayerIdentity,
  joinOnlineRoom,
  offerOnlineDraw,
  pushOnlineMove,
  requestOrStartOnlineRematch,
  resignOnlineRoom,
  respondOnlineDraw,
  sendRoomHeartbeat,
  subscribeOnlineRoom,
} from '../services/firebaseMultiplayer';
import {
  TIME_CONTROL_PRESETS,
  type BlunderWarningData,
  type BoardThemeId,
  type GameConfig,
  type GameEndStatus,
  type GameMode,
  type HintData,
  type MoveRecord,
  type OnlineRoomDoc,
  type PlayerColorChoice,
  type PlayStyle,
  type PuzzleCategory,
  type PuzzleItem,
  type PuzzleProgress,
  type SavedGameSlot,
} from '../types/chess';
import { buildRichPgn, downloadPgnFile, parsePgnOrFen } from '../utils/pgnTools';
import { toDanishSan } from '../utils/notation';

const DEFAULT_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const SLOTS_STORAGE_KEY = 'skak_chessgenius_slots_v1';
const AUTOSAVE_STORAGE_KEY = 'skak_chessgenius_autosave_v2';
const PUZZLE_PROGRESS_KEY = 'skak_puzzle_progress_v1';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

interface PendingPromotion {
  from: Square;
  to: Square;
  color: Color;
}

interface InitialAutosaveState {
  initialFen: string;
  fen: string;
  moveHistory: MoveRecord[];
  mode: 'ai' | 'pass';
  playerColor: Color;
  elo: number;
  playStyle: PlayStyle;
  openingBook: OpeningBookId;
  boardTheme: BoardThemeId;
  timeControlId: string;
}

function loadSavedSlotsFromStorage(): (SavedGameSlot | null)[] {
  try {
    const raw = localStorage.getItem(SLOTS_STORAGE_KEY);
    if (!raw) return Array.from({ length: 12 }, () => null);
    const parsed = JSON.parse(raw) as (SavedGameSlot | null)[];
    return Array.from({ length: 12 }, (_, idx) => parsed[idx] ?? null);
  } catch {
    return Array.from({ length: 12 }, () => null);
  }
}

function loadPuzzleProgress(): PuzzleProgress {
  try {
    const raw = localStorage.getItem(PUZZLE_PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PuzzleProgress;
      return {
        rating: parsed.rating ?? 1000,
        streak: parsed.streak ?? 0,
        bestStreak: parsed.bestStreak ?? 0,
        solvedIds: Array.isArray(parsed.solvedIds) ? parsed.solvedIds : [],
      };
    }
  } catch {
    // Fallback
  }
  return { rating: 1000, streak: 0, bestStreak: 0, solvedIds: [] };
}

function loadInitialState(): InitialAutosaveState {
  const fallback: InitialAutosaveState = {
    initialFen: DEFAULT_START_FEN,
    fen: DEFAULT_START_FEN,
    moveHistory: [],
    mode: 'ai',
    playerColor: 'w',
    elo: 1450,
    playStyle: 'balanced',
    openingBook: 'classic',
    boardTheme: 'walnut',
    timeControlId: 'none',
  };
  try {
    const raw = localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    if (!raw) return fallback;
    const saved = JSON.parse(raw) as Partial<InitialAutosaveState>;
    if (saved.fen && Array.isArray(saved.moveHistory)) {
      const startFen = saved.initialFen || DEFAULT_START_FEN;
      const c = new Chess(startFen);
      for (const m of saved.moveHistory) {
        c.move({ from: m.from, to: m.to, promotion: m.promotion });
      }
      return {
        initialFen: startFen,
        fen: c.fen(),
        moveHistory: saved.moveHistory,
        mode: saved.mode === 'pass' ? 'pass' : 'ai',
        playerColor: saved.playerColor ?? 'w',
        elo: saved.elo ?? 1450,
        playStyle: saved.playStyle ?? 'balanced',
        openingBook: saved.openingBook ?? 'classic',
        boardTheme: saved.boardTheme ?? 'walnut',
        timeControlId: saved.timeControlId ?? 'none',
      };
    }
  } catch {
    // Ignore corrupt autosave
  }
  return fallback;
}

function deriveChessEndStatus(c: Chess): { status: GameEndStatus; winner: Color | null } {
  if (c.isCheckmate()) {
    return { status: 'checkmate', winner: c.turn() === 'w' ? 'b' : 'w' };
  }
  if (c.isStalemate()) return { status: 'stalemate', winner: null };
  if (c.isThreefoldRepetition()) return { status: 'draw_repetition', winner: null };
  if (c.isInsufficientMaterial()) return { status: 'draw_insufficient', winner: null };
  if (c.isDraw()) return { status: 'draw_50move', winner: null };
  return { status: 'playing', winner: null };
}

export function useChessGame() {
  const [initial] = useState<InitialAutosaveState>(loadInitialState);

  // Core game configuration
  const [mode, setMode] = useState<GameMode>(initial.mode);
  const [playerColor, setPlayerColor] = useState<Color>(initial.playerColor);
  const [elo, setElo] = useState<number>(initial.elo);
  const [playStyle, setPlayStyle] = useState<PlayStyle>(initial.playStyle);
  const [openingBook, setOpeningBook] = useState<OpeningBookId>(initial.openingBook);
  const [boardTheme, setBoardTheme] = useState<BoardThemeId>(initial.boardTheme);
  const [boardFlipped, setBoardFlipped] = useState<boolean>(
    initial.mode === 'ai' && initial.playerColor === 'b'
  );

  // Chess Clock State
  const [timeControlId, setTimeControlId] = useState<string>(initial.timeControlId);
  const activeTimePreset = useMemo(
    () =>
      TIME_CONTROL_PRESETS.find((t) => t.id === timeControlId) ?? TIME_CONTROL_PRESETS[0],
    [timeControlId]
  );
  const [whiteTimeMs, setWhiteTimeMs] = useState<number>(
    activeTimePreset.initialSeconds * 1000
  );
  const [blackTimeMs, setBlackTimeMs] = useState<number>(
    activeTimePreset.initialSeconds * 1000
  );
  const [customTermination, setCustomTermination] = useState<{
    status: GameEndStatus;
    winner: Color | null;
  } | null>(null);

  // Learning & Audio Settings
  const [showLegalMoves, setShowLegalMoves] = useState<boolean>(true);
  const [coachWarnBlunders, setCoachWarnBlunders] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => soundEngine.isEnabled());

  // Core Board & Replay State
  const chessRef = useRef<Chess | null>(null);
  const [initialFen, setInitialFen] = useState<string>(initial.initialFen);
  const [fen, setFen] = useState<string>(initial.fen);
  const [moveHistory, setMoveHistory] = useState<MoveRecord[]>(initial.moveHistory);
  const [viewPly, setViewPly] = useState<number | null>(null); // null = live latest move
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);

  const getChess = useCallback((): Chess => {
    if (!chessRef.current) {
      const c = new Chess(initial.initialFen);
      for (const m of initial.moveHistory) {
        c.move({ from: m.from, to: m.to, promotion: m.promotion });
      }
      chessRef.current = c;
    }
    return chessRef.current;
  }, [initial.initialFen, initial.moveHistory]);

  // Engine & Coach State
  const [isAiThinking, setIsAiThinking] = useState<boolean>(false);
  const [isHintLoading, setIsHintLoading] = useState<boolean>(false);
  const [hintData, setHintData] = useState<HintData | null>(null);
  const [blunderWarning, setBlunderWarning] = useState<BlunderWarningData | null>(null);
  const [evalCpWhite, setEvalCpWhite] = useState<number | null>(20);
  const [mateWhite, setMateWhite] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('Klar til spil — Hvid trækker');

  // Træningsopgaver (Puzzle Mode) State
  const [puzzleCategory, setPuzzleCategory] = useState<PuzzleCategory | 'all'>('all');
  const [activePuzzle, setActivePuzzle] = useState<PuzzleItem | null>(null);
  const [puzzleStepIndex, setPuzzleStepIndex] = useState<number>(0);
  const [puzzleStatus, setPuzzleStatus] = useState<'solving' | 'wrong' | 'solved'>('solving');
  const [puzzleHintLevel, setPuzzleHintLevel] = useState<number>(0); // 0 = none, 1 = piece, 2 = full move
  const [puzzleHadMistake, setPuzzleHadMistake] = useState<boolean>(false);
  const [puzzleProgress, setPuzzleProgress] = useState<PuzzleProgress>(loadPuzzleProgress);

  // Firebase Online Multiplayer State
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomDoc | null>(null);
  const [localIdentity] = useState(getLocalPlayerIdentity);
  const onlineUnsubRef = useRef<(() => void) | null>(null);
  const prevOnlinePlyRef = useRef<number>(0);
  const prevGuestIdRef = useRef<string | null>(null);

  // 12 Memory Slots
  const [savedSlots, setSavedSlots] = useState<(SavedGameSlot | null)[]>(loadSavedSlotsFromStorage);

  // Session guard & baseline refs
  const gameSessionIdRef = useRef<number>(1);
  const lastTickSecondRef = useRef<number>(-1);
  const preMoveBaselineRef = useRef<{
    fen: string;
    scoreCpWhite: number | null;
    mateWhite: number | null;
    bestMoveUci: string | null;
  } | null>(null);

  // Persist autosave for local AI / Pass & Play games
  useEffect(() => {
    if (mode !== 'ai' && mode !== 'pass') return;
    try {
      localStorage.setItem(
        AUTOSAVE_STORAGE_KEY,
        JSON.stringify({
          initialFen,
          fen,
          moveHistory,
          mode,
          playerColor,
          elo,
          playStyle,
          openingBook,
          boardTheme,
          timeControlId,
        })
      );
    } catch {
      // Ignore storage quota
    }
  }, [
    initialFen,
    fen,
    moveHistory,
    mode,
    playerColor,
    elo,
    playStyle,
    openingBook,
    boardTheme,
    timeControlId,
  ]);

  // Displayed FEN (supports stepping backward/forward through move history!)
  const displayedFen = useMemo(() => {
    if (viewPly === null) return fen;
    if (viewPly <= 0) return initialFen;
    const rec = moveHistory[Math.min(viewPly, moveHistory.length) - 1];
    return rec ? rec.fenAfter : fen;
  }, [viewPly, fen, initialFen, moveHistory]);

  const isViewingHistory = viewPly !== null && viewPly < moveHistory.length;

  // Derived board & rules state
  const gameState = useMemo(() => {
    const liveChess = new Chess(fen);
    const displayChess = isViewingHistory ? new Chess(displayedFen) : liveChess;

    const turn = liveChess.turn();
    const inCheck = displayChess.inCheck();
    let kingInCheckSquare: Square | null = null;
    if (inCheck) {
      const b = displayChess.board();
      for (let r = 0; r < 8; r++) {
        for (let col = 0; col < 8; col++) {
          const piece = b[r][col];
          if (piece && piece.type === 'k' && piece.color === displayChess.turn()) {
            kingInCheckSquare = piece.square;
          }
        }
      }
    }

    const naturalEnd = deriveChessEndStatus(liveChess);
    let status: GameEndStatus = naturalEnd.status;
    let winner: Color | null = naturalEnd.winner;

    if (mode === 'online' && onlineRoom && onlineRoom.endReason !== 'playing') {
      status = onlineRoom.endReason;
      winner = onlineRoom.winner;
    } else if (customTermination) {
      status = customTermination.status;
      winner = customTermination.winner;
    }

    const isGameOver = mode === 'puzzle' ? false : status !== 'playing';

    return {
      board: displayChess.board(),
      turn,
      inCheck,
      kingInCheckSquare,
      isCheckmate: status === 'checkmate',
      isStalemate: status === 'stalemate',
      isGameOver,
      status,
      winner,
    };
  }, [fen, displayedFen, isViewingHistory, mode, onlineRoom, customTermination]);

  // Opening recognition
  const currentOpening = useMemo(() => {
    if (initialFen !== DEFAULT_START_FEN) return null;
    const sans = moveHistory.map((m) => m.san);
    return detectOpening(sans);
  }, [moveHistory, initialFen]);

  // Material & captured pieces (reflects displayed board!)
  const materialInfo = useMemo(() => {
    const visibleMoves =
      viewPly === null ? moveHistory : moveHistory.slice(0, viewPly);
    const capturedByWhite: PieceSymbol[] = [];
    const capturedByBlack: PieceSymbol[] = [];

    for (const m of visibleMoves) {
      if (m.captured) {
        if (m.color === 'w') capturedByWhite.push(m.captured);
        else capturedByBlack.push(m.captured);
      }
    }

    const order: Record<PieceSymbol, number> = { q: 1, r: 2, b: 3, n: 4, p: 5, k: 6 };
    capturedByWhite.sort((a, b) => order[a] - order[b]);
    capturedByBlack.sort((a, b) => order[a] - order[b]);

    let whiteScore = 0;
    let blackScore = 0;
    for (const row of gameState.board) {
      for (const cell of row) {
        if (!cell) continue;
        if (cell.color === 'w') whiteScore += PIECE_VALUES[cell.type];
        else blackScore += PIECE_VALUES[cell.type];
      }
    }

    return {
      capturedByWhite,
      capturedByBlack,
      diffWhite: whiteScore - blackScore,
    };
  }, [moveHistory, viewPly, gameState.board]);

  // Legal moves for selected square
  const legalMovesForSelected = useMemo(() => {
    if (!selectedSquare || isViewingHistory) return [];
    if (mode !== 'puzzle' && gameState.isGameOver) return [];
    if (mode === 'puzzle' && puzzleStatus === 'solved') return [];
    if (mode === 'online' && onlineRoom?.status !== 'playing') return [];
    if ((mode === 'ai' || mode === 'online' || mode === 'puzzle') && gameState.turn !== playerColor) {
      return [];
    }

    const c = new Chess(fen);
    const piece = c.get(selectedSquare);
    if (!piece || piece.color !== gameState.turn) return [];
    return c.moves({ square: selectedSquare, verbose: true });
  }, [
    selectedSquare,
    isViewingHistory,
    mode,
    gameState.isGameOver,
    gameState.turn,
    puzzleStatus,
    onlineRoom?.status,
    playerColor,
    fen,
  ]);

  // Play move audio
  const playMoveAudio = useCallback(
    (moveObj: Move, nextChess: Chess) => {
      if (mode !== 'puzzle' && nextChess.isGameOver()) {
        if (nextChess.isCheckmate()) {
          const winColor = nextChess.turn() === 'w' ? 'b' : 'w';
          const outcome =
            mode === 'pass' ? 'win' : winColor === playerColor ? 'win' : 'loss';
          soundEngine.playCheck();
          setTimeout(() => soundEngine.playGameOver(outcome), 180);
        } else {
          soundEngine.playMove();
          setTimeout(() => soundEngine.playGameOver('draw'), 160);
        }
        return;
      }

      if (nextChess.inCheck()) {
        soundEngine.playCheck();
      } else if (moveObj.promotion) {
        soundEngine.playPromote();
      } else if (moveObj.san === 'O-O' || moveObj.san === 'O-O-O') {
        soundEngine.playCastle();
      } else if (moveObj.captured) {
        soundEngine.playCapture();
      } else {
        soundEngine.playMove();
      }
    },
    [mode, playerColor]
  );

  // ================= CHESS CLOCK ENGINE =================
  const isClockEnabled =
    mode === 'online'
      ? (onlineRoom?.initialSeconds ?? 0) > 0
      : mode === 'puzzle'
      ? false
      : activeTimePreset.initialSeconds > 0;

  useEffect(() => {
    if (!isClockEnabled || gameState.isGameOver || blunderWarning) return;
    if (mode === 'online' && onlineRoom?.status !== 'playing') return;
    // Clock starts after White's 1st move!
    if (moveHistory.length === 0) return;

    let lastTick = performance.now();
    const interval = setInterval(() => {
      const nowPerf = performance.now();
      const deltaMs = nowPerf - lastTick;
      lastTick = nowPerf;

      const activeTurn = gameState.turn;

      if (mode === 'online' && onlineRoom && onlineRoom.lastMoveTimestamp) {
        const elapsedSinceMove = Math.max(0, Date.now() - onlineRoom.lastMoveTimestamp);
        if (activeTurn === 'w') {
          const nextW = Math.max(0, onlineRoom.whiteTimeMs - elapsedSinceMove);
          setWhiteTimeMs(nextW);
          setBlackTimeMs(onlineRoom.blackTimeMs);
          if (nextW <= 0 && playerColor === 'b') {
            claimOnlineTimeoutVictory(onlineRoom.roomCode, 'b', 0, onlineRoom.blackTimeMs);
          }
        } else {
          const nextB = Math.max(0, onlineRoom.blackTimeMs - elapsedSinceMove);
          setBlackTimeMs(nextB);
          setWhiteTimeMs(onlineRoom.whiteTimeMs);
          if (nextB <= 0 && playerColor === 'w') {
            claimOnlineTimeoutVictory(onlineRoom.roomCode, 'w', onlineRoom.whiteTimeMs, 0);
          }
        }
        return;
      }

      // Local clock (AI or Pass & Play)
      if (activeTurn === 'w') {
        setWhiteTimeMs((prev) => {
          const next = Math.max(0, prev - deltaMs);
          const sec = Math.ceil(next / 1000);
          if (next > 0 && sec <= 15 && sec !== lastTickSecondRef.current) {
            lastTickSecondRef.current = sec;
            if (mode === 'pass' || playerColor === 'w') soundEngine.playClockTick();
          }
          if (next <= 0) {
            setCustomTermination({ status: 'timeout', winner: 'b' });
            soundEngine.playGameOver(mode === 'ai' && playerColor === 'w' ? 'loss' : 'win');
          }
          return next;
        });
      } else {
        setBlackTimeMs((prev) => {
          const next = Math.max(0, prev - deltaMs);
          const sec = Math.ceil(next / 1000);
          if (next > 0 && sec <= 15 && sec !== lastTickSecondRef.current) {
            lastTickSecondRef.current = sec;
            if (mode === 'pass' || playerColor === 'b') soundEngine.playClockTick();
          }
          if (next <= 0) {
            setCustomTermination({ status: 'timeout', winner: 'w' });
            soundEngine.playGameOver(mode === 'ai' && playerColor === 'b' ? 'loss' : 'win');
          }
          return next;
        });
      }
    }, 100);

    return () => clearInterval(interval);
  }, [
    isClockEnabled,
    gameState.isGameOver,
    gameState.turn,
    blunderWarning,
    mode,
    onlineRoom,
    moveHistory.length,
    playerColor,
  ]);

  // Pre-evaluate baseline for Coach Blunder Warning (only in AI/Pass or coaching-enabled Online)
  const isCoachAllowedInCurrentGame =
    mode === 'ai' ||
    mode === 'pass' ||
    (mode === 'online' && Boolean(onlineRoom?.allowCoach));

  useEffect(() => {
    if (mode === 'puzzle' || gameState.isGameOver || isViewingHistory) return;
    if (!isCoachAllowedInCurrentGame || !coachWarnBlunders) return;
    const isHumanTurn = mode === 'pass' || gameState.turn === playerColor;
    if (!isHumanTurn || blunderWarning) return;

    const sessionAtStart = gameSessionIdRef.current;
    const currentFen = fen;

    stockfishEngine
      .evaluatePosition(currentFen, 9)
      .then((res) => {
        if (gameSessionIdRef.current !== sessionAtStart) return;
        preMoveBaselineRef.current = {
          fen: currentFen,
          scoreCpWhite: res.scoreCpWhite,
          mateWhite: res.mateWhite,
          bestMoveUci: res.bestMoveUci,
        };
        if (res.scoreCpWhite !== null) setEvalCpWhite(res.scoreCpWhite);
        setMateWhite(res.mateWhite);
      })
      .catch(() => {});
  }, [
    fen,
    mode,
    playerColor,
    gameState.turn,
    gameState.isGameOver,
    isViewingHistory,
    isCoachAllowedInCurrentGame,
    coachWarnBlunders,
    blunderWarning,
  ]);

  // ================= AI TURN EXECUTION =================
  const triggerAiTurnIfNeeded = useCallback(
    async (
      currentFen: string,
      historyRecords: MoveRecord[],
      sessionId: number,
      overrideCfg?: {
        mode: GameMode;
        playerColor: Color;
        elo: number;
        playStyle: PlayStyle;
        openingBook: OpeningBookId;
        incrementSec?: number;
      }
    ) => {
      const activeMode = overrideCfg?.mode ?? mode;
      const activePlayerColor = overrideCfg?.playerColor ?? playerColor;
      const activeElo = overrideCfg?.elo ?? elo;
      const activeStyle = overrideCfg?.playStyle ?? playStyle;
      const activeBook = overrideCfg?.openingBook ?? openingBook;
      const incSec = overrideCfg?.incrementSec ?? activeTimePreset.incrementSeconds;

      if (activeMode !== 'ai') return;
      const tempChess = new Chess(currentFen);
      if (tempChess.isGameOver()) return;
      if (tempChess.turn() === activePlayerColor) return;

      setIsAiThinking(true);
      setStatusMessage(`ChessGenius (${activeElo} ELO) tænker...`);
      const startedAt = performance.now();

      try {
        const result = await stockfishEngine.computeAiMove({
          fen: currentFen,
          moveHistorySan: historyRecords.map((m) => m.san),
          elo: activeElo,
          playStyle: activeStyle,
          openingBook: activeBook,
        });

        const elapsed = performance.now() - startedAt;
        if (elapsed < 340) {
          await new Promise((r) => setTimeout(r, 340 - elapsed));
        }

        if (gameSessionIdRef.current !== sessionId) return;

        const from = result.moveUci.slice(0, 2) as Square;
        const to = result.moveUci.slice(2, 4) as Square;
        const promotion =
          result.moveUci.length > 4 ? (result.moveUci[4] as PieceSymbol) : undefined;

        const c = getChess();
        const moveRes = c.move({ from, to, promotion });
        if (!moveRes) return;

        // Apply Fischer increment if clock was already running
        if (historyRecords.length >= 1 && incSec > 0) {
          if (moveRes.color === 'w') setWhiteTimeMs((t) => t + incSec * 1000);
          else setBlackTimeMs((t) => t + incSec * 1000);
        }

        const nextFen = c.fen();
        const nextPly = historyRecords.length + 1;
        const newRecord: MoveRecord = {
          ply: nextPly,
          moveNumber: Math.ceil(nextPly / 2),
          color: moveRes.color,
          san: moveRes.san,
          lan: `${moveRes.from}${moveRes.to}${moveRes.promotion ?? ''}`,
          from: moveRes.from,
          to: moveRes.to,
          captured: moveRes.captured,
          promotion: moveRes.promotion,
          fenAfter: nextFen,
        };

        const updatedHistory = [...historyRecords, newRecord];
        setFen(nextFen);
        setMoveHistory(updatedHistory);
        setViewPly(null);
        if (result.evalWhiteCp !== null) setEvalCpWhite(result.evalWhiteCp);
        setMateWhite(result.mateWhite);

        playMoveAudio(moveRes, c);
        setStatusMessage(
          result.fromBook
            ? `Bogtræk spillet: ${toDanishSan(moveRes.san)} — Din tur`
            : `Computer spillede ${toDanishSan(moveRes.san)} — Din tur`
        );
      } catch (err) {
        console.error('AI træk-fejl:', err);
      } finally {
        if (gameSessionIdRef.current === sessionId) {
          setIsAiThinking(false);
        }
      }
    },
    [mode, playerColor, elo, playStyle, openingBook, activeTimePreset.incrementSeconds, getChess, playMoveAudio]
  );

  // Resume AI turn on initial page load if autosave was on AI's move
  useEffect(() => {
    const c = getChess();
    if (mode === 'ai' && !c.isGameOver() && c.turn() !== playerColor) {
      const id = setTimeout(() => {
        triggerAiTurnIfNeeded(c.fen(), moveHistory, gameSessionIdRef.current);
      }, 60);
      return () => clearTimeout(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ================= PUZZLE MODE HELPERS =================
  const loadPuzzle = useCallback((puzzle: PuzzleItem) => {
    gameSessionIdRef.current++;
    stockfishEngine.cancelAllPending();

    const c = new Chess(puzzle.fen);
    chessRef.current = c;
    const solverColor = c.turn();

    setMode('puzzle');
    setActivePuzzle(puzzle);
    setPuzzleStepIndex(0);
    setPuzzleStatus('solving');
    setPuzzleHintLevel(0);
    setPuzzleHadMistake(false);

    setPlayerColor(solverColor);
    setBoardFlipped(solverColor === 'b');
    setInitialFen(puzzle.fen);
    setFen(puzzle.fen);
    setMoveHistory([]);
    setViewPly(null);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setHintData(null);
    setBlunderWarning(null);
    setCustomTermination(null);
    setIsAiThinking(false);
    setStatusMessage(
      `Opgave (${puzzle.elo} ELO): ${
        solverColor === 'w' ? 'Hvid' : 'Sort'
      } trækker og vinder!`
    );
  }, []);

  const startPuzzleTraining = useCallback(
    (category: PuzzleCategory | 'all' = 'all', specificPuzzle?: PuzzleItem) => {
      soundEngine.playButtonBeep();
      setPuzzleCategory(category);
      if (specificPuzzle) {
        loadPuzzle(specificPuzzle);
        return;
      }
      const pool =
        category === 'all'
          ? CHESS_PUZZLES
          : CHESS_PUZZLES.filter((p) => p.category === category);
      const unsolved = pool.filter((p) => !puzzleProgress.solvedIds.includes(p.id));
      const chosen = (unsolved.length > 0 ? unsolved : pool)[0] ?? CHESS_PUZZLES[0];
      loadPuzzle(chosen);
    },
    [loadPuzzle, puzzleProgress.solvedIds]
  );

  const nextPuzzle = useCallback(() => {
    soundEngine.playButtonBeep();
    const pool =
      puzzleCategory === 'all'
        ? CHESS_PUZZLES
        : CHESS_PUZZLES.filter((p) => p.category === puzzleCategory);
    if (pool.length === 0) return;

    const currentIdx = activePuzzle
      ? pool.findIndex((p) => p.id === activePuzzle.id)
      : -1;
    const nextItem = pool[(currentIdx + 1) % pool.length];
    loadPuzzle(nextItem);
  }, [puzzleCategory, activePuzzle, loadPuzzle]);

  const retryCurrentPuzzle = useCallback(() => {
    if (!activePuzzle) return;
    soundEngine.playButtonBeep();
    loadPuzzle(activePuzzle);
  }, [activePuzzle, loadPuzzle]);

  // ================= ONLINE MULTIPLAYER SUBSCRIPTION =================
  const bindOnlineRoomListener = useCallback(
    (roomDocInitial: OnlineRoomDoc) => {
      if (onlineUnsubRef.current) {
        onlineUnsubRef.current();
        onlineUnsubRef.current = null;
      }

      gameSessionIdRef.current++;
      stockfishEngine.cancelAllPending();

      const myId = localIdentity.playerId;
      const myCol: Color = roomDocInitial.whitePlayerId === myId ? 'w' : 'b';

      setMode('online');
      setOnlineRoom(roomDocInitial);
      setPlayerColor(myCol);
      setBoardFlipped(myCol === 'b');
      setInitialFen(roomDocInitial.initialFen);
      setFen(roomDocInitial.fen);
      setMoveHistory(roomDocInitial.moveHistory);
      setWhiteTimeMs(roomDocInitial.whiteTimeMs);
      setBlackTimeMs(roomDocInitial.blackTimeMs);
      setViewPly(null);
      setSelectedSquare(null);
      setPendingPromotion(null);
      setHintData(null);
      setBlunderWarning(null);
      setCustomTermination(null);

      prevOnlinePlyRef.current = roomDocInitial.moveHistory.length;
      prevGuestIdRef.current = roomDocInitial.guestId;

      const c = new Chess(roomDocInitial.initialFen);
      for (const m of roomDocInitial.moveHistory) {
        c.move({ from: m.from, to: m.to, promotion: m.promotion });
      }
      chessRef.current = c;

      setStatusMessage(
        roomDocInitial.status === 'waiting'
          ? `Venter på modstander • Rumkode: ${roomDocInitial.roomCode}`
          : `Online-kamp i gang • Rum ${roomDocInitial.roomCode}`
      );

      onlineUnsubRef.current = subscribeOnlineRoom(roomDocInitial.roomCode, (updated) => {
        setOnlineRoom(updated);

        const resolvedMyColor: Color = updated.whitePlayerId === myId ? 'w' : 'b';
        setPlayerColor(resolvedMyColor);

        // Notify if guest just joined!
        if (!prevGuestIdRef.current && updated.guestId) {
          soundEngine.playNotification();
          setStatusMessage(`${updated.guestName || 'Modstander'} tilsluttede sig rummet!`);
        }
        prevGuestIdRef.current = updated.guestId;

        // Rebuild local chess instance if move history changed (including rematch reset!)
        if (updated.moveHistory.length !== prevOnlinePlyRef.current) {
          const rebuilt = new Chess(updated.initialFen);
          let lastMoveObj: Move | null = null;
          for (const m of updated.moveHistory) {
            lastMoveObj = rebuilt.move({
              from: m.from,
              to: m.to,
              promotion: m.promotion,
            });
          }
          chessRef.current = rebuilt;
          setInitialFen(updated.initialFen);
          setFen(rebuilt.fen());
          setMoveHistory(updated.moveHistory);
          setWhiteTimeMs(updated.whiteTimeMs);
          setBlackTimeMs(updated.blackTimeMs);
          setViewPly(null);
          setHintData(null);

          if (updated.moveHistory.length === 0 && prevOnlinePlyRef.current > 0) {
            // Rematch started — flip board to new assigned color!
            setBoardFlipped(resolvedMyColor === 'b');
            soundEngine.playNotification();
            setStatusMessage(
              `Revanche startet! Du spiller nu ${
                resolvedMyColor === 'w' ? 'Hvid' : 'Sort'
              }.`
            );
          } else if (lastMoveObj && lastMoveObj.color !== resolvedMyColor) {
            playMoveAudio(lastMoveObj, rebuilt);
            setStatusMessage(
              `Modstander spillede ${toDanishSan(lastMoveObj.san)} — Din tur!`
            );
          }

          prevOnlinePlyRef.current = updated.moveHistory.length;
        }
      });
    },
    [localIdentity.playerId, playMoveAudio]
  );

  // Presence heartbeat every 15s while in an online room
  useEffect(() => {
    if (mode !== 'online' || !onlineRoom) return;
    const isHost = onlineRoom.hostId === localIdentity.playerId;
    sendRoomHeartbeat(onlineRoom.roomCode, isHost);
    const timer = setInterval(() => {
      sendRoomHeartbeat(onlineRoom.roomCode, isHost);
    }, 15000);
    return () => clearInterval(timer);
  }, [mode, onlineRoom, localIdentity.playerId]);

  // Cleanup Firestore subscription on unmount
  useEffect(() => {
    return () => {
      onlineUnsubRef.current?.();
    };
  }, []);

  const hostOnlineGame = useCallback(
    async (params: {
      playerName: string;
      colorChoice: PlayerColorChoice;
      timeControlId: string;
      allowCoach: boolean;
    }) => {
      const preset =
        TIME_CONTROL_PRESETS.find((t) => t.id === params.timeControlId) ??
        TIME_CONTROL_PRESETS[7];
      const roomDoc = await createOnlineRoom({
        hostName: params.playerName,
        colorChoice: params.colorChoice,
        timeControl: preset,
        allowCoach: params.allowCoach,
      });
      bindOnlineRoomListener(roomDoc);
      return roomDoc;
    },
    [bindOnlineRoomListener]
  );

  const joinOnlineGame = useCallback(
    async (roomCode: string, playerName: string) => {
      const roomDoc = await joinOnlineRoom(roomCode, playerName);
      bindOnlineRoomListener(roomDoc);
      return roomDoc;
    },
    [bindOnlineRoomListener]
  );

  const leaveOnlineRoom = useCallback(() => {
    onlineUnsubRef.current?.();
    onlineUnsubRef.current = null;
    setOnlineRoom(null);
    // Clean URL query param if present
    const url = new URL(window.location.href);
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  // ================= MOVE EXECUTION (ALL MODES) =================
  const executeMove = useCallback(
    async (from: Square, to: Square, promotionPiece?: PieceSymbol): Promise<boolean> => {
      if (isAiThinking || blunderWarning || isViewingHistory) return false;
      const c = getChess();
      if (mode !== 'puzzle' && gameState.isGameOver) return false;
      if (mode === 'online' && onlineRoom?.status !== 'playing') return false;
      if ((mode === 'ai' || mode === 'online' || mode === 'puzzle') && c.turn() !== playerColor) {
        return false;
      }

      const matchingMoves = c
        .moves({ square: from, verbose: true })
        .filter((m) => m.to === to);
      if (matchingMoves.length === 0) return false;

      const isPromotion = matchingMoves.some((m) => Boolean(m.promotion));
      if (isPromotion && !promotionPiece) {
        setPendingPromotion({ from, to, color: c.turn() });
        setSelectedSquare(null);
        return true;
      }

      const playedUci = `${from}${to}${promotionPiece ?? ''}`;

      // --- PUZZLE MODE VALIDATION ---
      if (mode === 'puzzle' && activePuzzle) {
        const expectedUci = activePuzzle.solutionUci[puzzleStepIndex];
        if (playedUci !== expectedUci) {
          soundEngine.playWarning();
          setPuzzleStatus('wrong');
          setPuzzleHadMistake(true);
          setSelectedSquare(null);
          setPendingPromotion(null);
          setStatusMessage('Ikke helt det bedste træk — prøv igen eller brug et hint!');

          setPuzzleProgress((prev) => {
            const nextRating = Math.max(500, prev.rating - 12);
            const updated: PuzzleProgress = {
              ...prev,
              rating: prev.streak > 0 || !puzzleHadMistake ? nextRating : prev.rating,
              streak: 0,
            };
            localStorage.setItem(PUZZLE_PROGRESS_KEY, JSON.stringify(updated));
            return updated;
          });
          return false;
        }

        // Correct puzzle move!
        const moveRes = c.move({ from, to, promotion: promotionPiece });
        if (!moveRes) return false;

        const nextFen = c.fen();
        const nextPly = moveHistory.length + 1;
        const playerRec: MoveRecord = {
          ply: nextPly,
          moveNumber: Math.ceil(nextPly / 2),
          color: moveRes.color,
          san: moveRes.san,
          lan: playedUci,
          from: moveRes.from,
          to: moveRes.to,
          captured: moveRes.captured,
          promotion: moveRes.promotion,
          fenAfter: nextFen,
        };

        const updatedHistory = [...moveHistory, playerRec];
        setFen(nextFen);
        setMoveHistory(updatedHistory);
        setSelectedSquare(null);
        setPendingPromotion(null);
        setHintData(null);
        setPuzzleHintLevel(0);

        // Check if puzzle is now completely solved!
        if (puzzleStepIndex + 1 >= activePuzzle.solutionUci.length) {
          soundEngine.playPuzzleSolved();
          setPuzzleStatus('solved');
          setStatusMessage(`Flot løst! ${activePuzzle.explanationDa}`);

          setPuzzleProgress((prev) => {
            const alreadySolved = prev.solvedIds.includes(activePuzzle.id);
            const gain = puzzleHadMistake ? 6 : Math.max(10, Math.round(18 + (activePuzzle.elo - prev.rating) / 40));
            const nextRating = prev.rating + (alreadySolved ? 2 : gain);
            const nextStreak = puzzleHadMistake ? prev.streak : prev.streak + 1;
            const updated: PuzzleProgress = {
              rating: nextRating,
              streak: nextStreak,
              bestStreak: Math.max(prev.bestStreak, nextStreak),
              solvedIds: alreadySolved ? prev.solvedIds : [...prev.solvedIds, activePuzzle.id],
            };
            localStorage.setItem(PUZZLE_PROGRESS_KEY, JSON.stringify(updated));
            return updated;
          });
          return true;
        }

        // Otherwise play opponent's automatic puzzle reply after 380ms!
        playMoveAudio(moveRes, c);
        setPuzzleStatus('solving');
        setStatusMessage('Rigtigt træk! Find nu opfølgningen...');
        const replyUci = activePuzzle.solutionUci[puzzleStepIndex + 1];
        const sessionAtMove = gameSessionIdRef.current;

        setTimeout(() => {
          if (gameSessionIdRef.current !== sessionAtMove) return;
          const rFrom = replyUci.slice(0, 2) as Square;
          const rTo = replyUci.slice(2, 4) as Square;
          const rPromo = replyUci.length > 4 ? (replyUci[4] as PieceSymbol) : undefined;
          const replyRes = c.move({ from: rFrom, to: rTo, promotion: rPromo });
          if (!replyRes) return;

          const afterReplyFen = c.fen();
          const replyPly = updatedHistory.length + 1;
          const replyRec: MoveRecord = {
            ply: replyPly,
            moveNumber: Math.ceil(replyPly / 2),
            color: replyRes.color,
            san: replyRes.san,
            lan: replyUci,
            from: replyRes.from,
            to: replyRes.to,
            captured: replyRes.captured,
            promotion: replyRes.promotion,
            fenAfter: afterReplyFen,
          };
          setFen(afterReplyFen);
          setMoveHistory([...updatedHistory, replyRec]);
          setPuzzleStepIndex(puzzleStepIndex + 2);
          playMoveAudio(replyRes, c);
        }, 380);

        return true;
      }

      // --- STANDARD / ONLINE MOVE EXECUTION ---
      const preFen = c.fen();
      const moverColor = c.turn();
      const moveRes = c.move({ from, to, promotion: promotionPiece });
      if (!moveRes) return false;

      const nextFen = c.fen();
      const nextPly = moveHistory.length + 1;
      const newRecord: MoveRecord = {
        ply: nextPly,
        moveNumber: Math.ceil(nextPly / 2),
        color: moveRes.color,
        san: moveRes.san,
        lan: playedUci,
        from: moveRes.from,
        to: moveRes.to,
        captured: moveRes.captured,
        promotion: moveRes.promotion,
        fenAfter: nextFen,
      };

      const updatedHistory = [...moveHistory, newRecord];
      setFen(nextFen);
      setMoveHistory(updatedHistory);
      setViewPly(null);
      setSelectedSquare(null);
      setPendingPromotion(null);
      setHintData(null);

      // Apply Fischer increment locally if clock was active
      let nextWMs = whiteTimeMs;
      let nextBMs = blackTimeMs;
      if (moveHistory.length >= 1) {
        const incMs =
          mode === 'online'
            ? (onlineRoom?.incrementSeconds ?? 0) * 1000
            : activeTimePreset.incrementSeconds * 1000;
        if (incMs > 0) {
          if (moverColor === 'w') {
            nextWMs = whiteTimeMs + incMs;
            setWhiteTimeMs(nextWMs);
          } else {
            nextBMs = blackTimeMs + incMs;
            setBlackTimeMs(nextBMs);
          }
        }
      }

      playMoveAudio(moveRes, c);
      const naturalEnd = deriveChessEndStatus(c);

      // Sync move to Firestore if in Online Multiplayer!
      if (mode === 'online' && onlineRoom) {
        prevOnlinePlyRef.current = updatedHistory.length;
        try {
          await pushOnlineMove({
            room: onlineRoom,
            nextFen,
            newMove: newRecord,
            whiteTimeMs: nextWMs,
            blackTimeMs: nextBMs,
            endReason: naturalEnd.status,
            winner: naturalEnd.winner,
          });
          setStatusMessage(
            naturalEnd.status === 'playing'
              ? `Du spillede ${toDanishSan(moveRes.san)} — Venter på modstander...`
              : 'Online-kamp afsluttet!'
          );
        } catch (err) {
          console.error('Fejl ved afsendelse af online-træk:', err);
        }
        return true;
      }

      if (c.isGameOver()) {
        setStatusMessage(
          c.isCheckmate()
            ? `Skakmat! ${moverColor === 'w' ? 'Hvid' : 'Sort'} vinder!`
            : 'Spillet er slut — Remis'
        );
        return true;
      }

      const sessionId = gameSessionIdRef.current;

      // Coach Blunder Check (local AI / Pass & Play)
      if (coachWarnBlunders && isCoachAllowedInCurrentGame) {
        try {
          const baseline =
            preMoveBaselineRef.current && preMoveBaselineRef.current.fen === preFen
              ? preMoveBaselineRef.current
              : await stockfishEngine.evaluatePosition(preFen, 8);

          const afterEval = await stockfishEngine.evaluatePosition(nextFen, 8);
          if (gameSessionIdRef.current !== sessionId) return true;

          if (afterEval.scoreCpWhite !== null) setEvalCpWhite(afterEval.scoreCpWhite);
          setMateWhite(afterEval.mateWhite);

          const sign = moverColor === 'w' ? 1 : -1;
          const beforePlayerCp = (baseline.scoreCpWhite ?? 0) * sign;
          const afterPlayerCp = (afterEval.scoreCpWhite ?? 0) * sign;
          const dropCp = beforePlayerCp - afterPlayerCp;

          const allowedOpponentForcedMate =
            afterEval.mateWhite !== null &&
            afterEval.mateWhite * sign < 0 &&
            (baseline.mateWhite === null || baseline.mateWhite * sign >= 0);

          const isSeriousBlunder =
            playedUci !== baseline.bestMoveUci &&
            beforePlayerCp > -450 &&
            (dropCp >= 175 || allowedOpponentForcedMate);

          if (isSeriousBlunder && baseline.bestMoveUci) {
            const coachAlt = buildDanishCoachExplanation(
              preFen,
              baseline.bestMoveUci,
              baseline.scoreCpWhite,
              baseline.mateWhite
            );

            soundEngine.playWarning();
            const pawnsLost = Math.max(1.5, Math.round((dropCp / 100) * 10) / 10);
            setBlunderWarning({
              playedMoveSan: moveRes.san,
              evalDropPawns: pawnsLost,
              betterMove: coachAlt
                ? { from: coachAlt.from, to: coachAlt.to, san: coachAlt.san }
                : undefined,
              reasonDa: allowedOpponentForcedMate
                ? `Advarsel: Trækket ${toDanishSan(moveRes.san)} tillader forceret mat!`
                : `Advarsel: Trækket ${toDanishSan(moveRes.san)} taber ca. ${pawnsLost.toFixed(1)} i stillingsværdi.`,
            });
            setStatusMessage(`Træner-advarsel: Vil du fortryde ${toDanishSan(moveRes.san)}?`);
            return true;
          }
        } catch {
          // Proceed normally
        }
      }

      if (mode === 'ai') {
        triggerAiTurnIfNeeded(nextFen, updatedHistory, sessionId);
      } else {
        setStatusMessage(`${c.turn() === 'w' ? 'Hvid' : 'Sort'} er i trækket`);
      }

      return true;
    },
    [
      isAiThinking,
      blunderWarning,
      isViewingHistory,
      getChess,
      mode,
      gameState.isGameOver,
      onlineRoom,
      playerColor,
      activePuzzle,
      puzzleStepIndex,
      puzzleHadMistake,
      moveHistory,
      whiteTimeMs,
      blackTimeMs,
      activeTimePreset.incrementSeconds,
      playMoveAudio,
      coachWarnBlunders,
      isCoachAllowedInCurrentGame,
      triggerAiTurnIfNeeded,
    ]
  );

  // Confirm playing despite Coach Blunder Warning
  const ignoreBlunderAndContinue = useCallback(() => {
    soundEngine.playButtonBeep();
    setBlunderWarning(null);
    const c = getChess();
    if (mode === 'ai' && !c.isGameOver()) {
      triggerAiTurnIfNeeded(c.fen(), moveHistory, gameSessionIdRef.current);
    } else {
      setStatusMessage(`${c.turn() === 'w' ? 'Hvid' : 'Sort'} er i trækket`);
    }
  }, [mode, moveHistory, getChess, triggerAiTurnIfNeeded]);

  // Undo Move (AI / Pass & Play)
  const undoMove = useCallback(
    (highlightCoachAlternative: boolean = false) => {
      if (mode === 'online') return;
      if (mode === 'puzzle') {
        retryCurrentPuzzle();
        return;
      }
      if (moveHistory.length === 0) return;
      soundEngine.playButtonBeep();

      gameSessionIdRef.current++;
      stockfishEngine.cancelAllPending();
      setIsAiThinking(false);
      setCustomTermination(null);

      const altMove = highlightCoachAlternative ? blunderWarning?.betterMove : undefined;
      setBlunderWarning(null);
      setPendingPromotion(null);
      setSelectedSquare(null);
      setViewPly(null);

      let pliesToUndo = 1;
      if (!blunderWarning && mode === 'ai') {
        const currentTurn = getChess().turn();
        if (currentTurn === playerColor && moveHistory.length >= 2) {
          pliesToUndo = 2;
        } else if (currentTurn !== playerColor && moveHistory.length >= 1) {
          pliesToUndo = 1;
        }
      }

      const targetHistory = moveHistory.slice(
        0,
        Math.max(0, moveHistory.length - pliesToUndo)
      );

      const rebuilt = new Chess(initialFen);
      for (const m of targetHistory) {
        rebuilt.move({ from: m.from, to: m.to, promotion: m.promotion });
      }
      chessRef.current = rebuilt;
      const nextFen = rebuilt.fen();
      setFen(nextFen);
      setMoveHistory(targetHistory);

      if (altMove) {
        setHintData({
          from: altMove.from,
          to: altMove.to,
          san: altMove.san,
          scoreCp: null,
          mateIn: null,
          messageDa: `Prøv i stedet ${toDanishSan(altMove.san)} — markeret på brættet.`,
        });
        setStatusMessage(`Træk fortrudt — Prøv trænerens forslag: ${toDanishSan(altMove.san)}`);
      } else {
        setHintData(null);
        setStatusMessage('Træk fortrudt');
      }

      if (mode === 'ai' && rebuilt.turn() !== playerColor) {
        triggerAiTurnIfNeeded(nextFen, targetHistory, gameSessionIdRef.current);
      }
    },
    [
      mode,
      moveHistory,
      blunderWarning,
      playerColor,
      initialFen,
      getChess,
      retryCurrentPuzzle,
      triggerAiTurnIfNeeded,
    ]
  );

  // Handle square click
  const handleSquareClick = useCallback(
    (sq: Square) => {
      if (isAiThinking || blunderWarning || isViewingHistory) return;
      if (mode !== 'puzzle' && gameState.isGameOver) return;
      if (mode === 'puzzle' && puzzleStatus === 'solved') return;
      if (mode === 'online' && onlineRoom?.status !== 'playing') return;
      if ((mode === 'ai' || mode === 'online' || mode === 'puzzle') && gameState.turn !== playerColor) {
        return;
      }

      const c = getChess();
      const clickedPiece = c.get(sq);

      if (selectedSquare) {
        if (selectedSquare === sq) {
          setSelectedSquare(null);
          return;
        }
        const canMoveThere = c
          .moves({ square: selectedSquare, verbose: true })
          .some((m) => m.to === sq);
        if (canMoveThere) {
          executeMove(selectedSquare, sq);
          return;
        }
      }

      if (clickedPiece && clickedPiece.color === gameState.turn) {
        soundEngine.playPickup();
        setSelectedSquare(sq);
      } else {
        setSelectedSquare(null);
      }
    },
    [
      isAiThinking,
      blunderWarning,
      isViewingHistory,
      mode,
      gameState.isGameOver,
      gameState.turn,
      puzzleStatus,
      onlineRoom?.status,
      playerColor,
      selectedSquare,
      getChess,
      executeMove,
    ]
  );

  const completePromotion = useCallback(
    (piece: PieceSymbol) => {
      if (!pendingPromotion) return;
      executeMove(pendingPromotion.from, pendingPromotion.to, piece);
    },
    [pendingPromotion, executeMove]
  );

  const cancelPromotion = useCallback(() => {
    setPendingPromotion(null);
  }, []);

  // Coach Hint (supports 2-step progressive hint in Puzzle Mode AND full Stockfish Coach in games!)
  const requestHint = useCallback(async () => {
    if (isAiThinking || isHintLoading || isViewingHistory) return;

    // Progressive 2-step hint for Træningsopgaver!
    if (mode === 'puzzle' && activePuzzle && puzzleStatus !== 'solved') {
      soundEngine.playButtonBeep();
      const expectedUci = activePuzzle.solutionUci[puzzleStepIndex];
      if (!expectedUci) return;
      const hFrom = expectedUci.slice(0, 2) as Square;
      const hTo = expectedUci.slice(2, 4) as Square;

      if (puzzleHintLevel === 0) {
        setPuzzleHintLevel(1);
        setSelectedSquare(hFrom);
        setHintData({
          from: hFrom,
          to: hTo,
          san: '',
          scoreCp: null,
          mateIn: null,
          onlyOrigin: true,
          messageDa: `Hint 1/2: Se på brikken på feltet ${hFrom.toUpperCase()} (${activePuzzle.motifDa}). Klik på Forslag igen for hele trækket.`,
        });
        setStatusMessage(`Hint 1/2: Flyt brikken på ${hFrom.toUpperCase()}`);
      } else {
        setPuzzleHintLevel(2);
        setSelectedSquare(hFrom);
        setHintData({
          from: hFrom,
          to: hTo,
          san: '',
          scoreCp: null,
          mateIn: null,
          onlyOrigin: false,
          messageDa: `Hint 2/2: Spil fra ${hFrom.toUpperCase()} til ${hTo.toUpperCase()}!`,
        });
        setStatusMessage(`Hint 2/2: Træk ${hFrom.toUpperCase()} → ${hTo.toUpperCase()}`);
      }
      return;
    }

    if (!isCoachAllowedInCurrentGame) return;
    if (gameState.isGameOver) return;
    if ((mode === 'ai' || mode === 'online') && gameState.turn !== playerColor) return;

    soundEngine.playButtonBeep();
    setIsHintLoading(true);
    setStatusMessage('Skaktræner analyserer bedste træk...');
    const sessionId = gameSessionIdRef.current;
    const currentFen = getChess().fen();

    try {
      const res = await stockfishEngine.evaluatePosition(currentFen, 12);
      if (gameSessionIdRef.current !== sessionId || !res.bestMoveUci) return;

      if (res.scoreCpWhite !== null) setEvalCpWhite(res.scoreCpWhite);
      setMateWhite(res.mateWhite);

      const explanation = buildDanishCoachExplanation(
        currentFen,
        res.bestMoveUci,
        res.scoreCpWhite,
        res.mateWhite
      );

      if (explanation) {
        setHintData({
          from: explanation.from,
          to: explanation.to,
          san: explanation.san,
          scoreCp: res.scoreCpWhite,
          mateIn: res.mateWhite,
          messageDa: explanation.messageDa,
        });
        setSelectedSquare(explanation.from);
        setStatusMessage(explanation.messageDa);
      }
    } catch (err) {
      console.error('Hint fejl:', err);
      setStatusMessage('Kunne ikke hente forslag');
    } finally {
      if (gameSessionIdRef.current === sessionId) {
        setIsHintLoading(false);
      }
    }
  }, [
    isAiThinking,
    isHintLoading,
    isViewingHistory,
    mode,
    activePuzzle,
    puzzleStatus,
    puzzleStepIndex,
    puzzleHintLevel,
    isCoachAllowedInCurrentGame,
    gameState.isGameOver,
    gameState.turn,
    playerColor,
    getChess,
  ]);

  // Start a new local game (AI or Pass & Play)
  const startNewGame = useCallback(
    (config?: Partial<GameConfig>) => {
      soundEngine.playButtonBeep();
      leaveOnlineRoom();
      gameSessionIdRef.current++;
      stockfishEngine.cancelAllPending();

      const nextMode = config?.mode ?? (mode === 'pass' ? 'pass' : 'ai');
      const nextElo = config?.elo ?? elo;
      const nextStyle = config?.playStyle ?? playStyle;
      const nextBook = config?.openingBook ?? openingBook;
      const nextTcId = config?.timeControlId ?? timeControlId;
      const tcPreset =
        TIME_CONTROL_PRESETS.find((t) => t.id === nextTcId) ?? TIME_CONTROL_PRESETS[0];

      const startFen = config?.initialFen || DEFAULT_START_FEN;
      const fresh = new Chess(startFen);

      let resolvedColor: Color = playerColor;
      if (config?.playerColorChoice) {
        resolvedColor =
          config.playerColorChoice === 'random'
            ? Math.random() < 0.5
              ? 'w'
              : 'b'
            : config.playerColorChoice;
      } else if (nextMode === 'pass') {
        resolvedColor = 'w';
      }

      chessRef.current = fresh;
      setMode(nextMode);
      setActivePuzzle(null);
      setPlayerColor(resolvedColor);
      setElo(nextElo);
      setPlayStyle(nextStyle);
      setOpeningBook(nextBook);
      setTimeControlId(nextTcId);
      setWhiteTimeMs(tcPreset.initialSeconds * 1000);
      setBlackTimeMs(tcPreset.initialSeconds * 1000);
      setCustomTermination(null);
      setBoardFlipped(nextMode === 'ai' && resolvedColor === 'b');

      setInitialFen(startFen);
      setFen(fresh.fen());
      setMoveHistory([]);
      setViewPly(null);
      setSelectedSquare(null);
      setPendingPromotion(null);
      setHintData(null);
      setBlunderWarning(null);
      setIsAiThinking(false);
      setIsHintLoading(false);
      setEvalCpWhite(20);
      setMateWhite(null);

      setStatusMessage(
        nextMode === 'ai'
          ? resolvedColor === 'w'
            ? 'Nyt spil startet — Du spiller Hvid'
            : 'Nyt spil startet — Du spiller Sort'
          : 'Nyt 2-spiller parti — Hvid starter'
      );

      if (nextMode === 'ai' && fresh.turn() !== resolvedColor) {
        const newSession = gameSessionIdRef.current;
        triggerAiTurnIfNeeded(fresh.fen(), [], newSession, {
          mode: nextMode,
          playerColor: resolvedColor,
          elo: nextElo,
          playStyle: nextStyle,
          openingBook: nextBook,
          incrementSec: tcPreset.incrementSeconds,
        });
      }
    },
    [mode, elo, playStyle, openingBook, timeControlId, playerColor, leaveOnlineRoom, triggerAiTurnIfNeeded]
  );

  // ================= PGN / FEN IMPORT, EXPORT & REPLAY STEPPER =================
  const getExportPgnString = useCallback((): string => {
    const whiteName =
      mode === 'online' && onlineRoom
        ? onlineRoom.whitePlayerId === onlineRoom.hostId
          ? onlineRoom.hostName
          : onlineRoom.guestName || 'Gæst'
        : mode === 'ai'
        ? playerColor === 'w'
          ? 'Spiller'
          : `ChessGenius Pro (${elo})`
        : 'Hvid';

    const blackName =
      mode === 'online' && onlineRoom
        ? onlineRoom.blackPlayerId === onlineRoom.hostId
          ? onlineRoom.hostName
          : onlineRoom.guestName || 'Gæst'
        : mode === 'ai'
        ? playerColor === 'b'
          ? 'Spiller'
          : `ChessGenius Pro (${elo})`
        : 'Sort';

    return buildRichPgn({
      initialFen,
      moveHistory,
      whiteName,
      blackName,
      status: gameState.status,
      winner: gameState.winner,
      eco: currentOpening?.eco,
      openingName: currentOpening?.nameDa,
      timeControlLabel: activeTimePreset.id !== 'none' ? activeTimePreset.id : undefined,
    });
  }, [
    mode,
    onlineRoom,
    playerColor,
    elo,
    initialFen,
    moveHistory,
    gameState.status,
    gameState.winner,
    currentOpening,
    activeTimePreset,
  ]);

  const exportDownloadPgn = useCallback(() => {
    soundEngine.playButtonBeep();
    downloadPgnFile(getExportPgnString());
  }, [getExportPgnString]);

  const importPgnOrFenGame = useCallback(
    (rawText: string, startReplayAtStart: boolean = true) => {
      const parsed = parsePgnOrFen(rawText);
      soundEngine.playButtonBeep();
      leaveOnlineRoom();
      gameSessionIdRef.current++;
      stockfishEngine.cancelAllPending();

      const c = new Chess(parsed.finalFen);
      chessRef.current = c;

      setMode('pass');
      setActivePuzzle(null);
      setInitialFen(parsed.initialFen);
      setFen(parsed.finalFen);
      setMoveHistory(parsed.moveHistory);
      setCustomTermination(null);
      setTimeControlId('none');
      setSelectedSquare(null);
      setPendingPromotion(null);
      setHintData(null);
      setBlunderWarning(null);
      setIsAiThinking(false);

      if (startReplayAtStart && parsed.moveHistory.length > 0) {
        setViewPly(0);
        setStatusMessage(
          `PGN indlæst (${parsed.moveHistory.length} træk) — Brug pilene til trinvis gennemspilning`
        );
      } else {
        setViewPly(null);
        setStatusMessage('Stilling indlæst — Klar til gennemspilning eller spil mod AI');
      }
    },
    [leaveOnlineRoom]
  );

  // Step through move history (|<, <, >, >|)
  const goToPly = useCallback(
    (targetPly: number | null) => {
      soundEngine.playButtonBeep();
      setSelectedSquare(null);
      if (targetPly === null || targetPly >= moveHistory.length) {
        setViewPly(null);
      } else {
        setViewPly(Math.max(0, targetPly));
      }
    },
    [moveHistory.length]
  );

  // Branch from currently viewed ply and play from here against Stockfish AI!
  const continueFromViewedPositionAgainstAi = useCallback(() => {
    soundEngine.playButtonBeep();
    leaveOnlineRoom();
    gameSessionIdRef.current++;
    stockfishEngine.cancelAllPending();

    const targetMoves =
      viewPly === null ? moveHistory : moveHistory.slice(0, viewPly);
    const rebuilt = new Chess(initialFen);
    for (const m of targetMoves) {
      rebuilt.move({ from: m.from, to: m.to, promotion: m.promotion });
    }

    chessRef.current = rebuilt;
    const nextTurn = rebuilt.turn();
    setMode('ai');
    setActivePuzzle(null);
    setPlayerColor(nextTurn);
    setBoardFlipped(nextTurn === 'b');
    setFen(rebuilt.fen());
    setMoveHistory(targetMoves);
    setViewPly(null);
    setCustomTermination(null);
    setHintData(null);
    setBlunderWarning(null);
    setStatusMessage(
      `Spiller videre herfra mod ChessGenius (${elo} ELO) — Du spiller ${
        nextTurn === 'w' ? 'Hvid' : 'Sort'
      }`
    );
  }, [viewPly, moveHistory, initialFen, elo, leaveOnlineRoom]);

  // ================= 12 MEMORY SLOTS =================
  const saveGameToSlot = useCallback(
    (slotNumber: number, customTitle?: string) => {
      if (slotNumber < 1 || slotNumber > 12) return;
      soundEngine.playButtonBeep();

      const savedMode: 'ai' | 'pass' = mode === 'pass' ? 'pass' : 'ai';
      const defaultTitle =
        customTitle?.trim() ||
        (savedMode === 'ai'
          ? `Mod AI (${elo} ELO)${currentOpening ? ` • ${currentOpening.nameDa}` : ''}`
          : `2 Spillere${currentOpening ? ` • ${currentOpening.nameDa}` : ''}`);

      const entry: SavedGameSlot = {
        slot: slotNumber,
        savedAt: new Date().toISOString(),
        title: defaultTitle,
        fen: getChess().fen(),
        pgn: getExportPgnString(),
        initialFen,
        moveHistory,
        mode: savedMode,
        playerColor,
        elo,
        playStyle,
        openingBook,
        timeControlId,
        openingName: currentOpening?.nameDa,
      };

      setSavedSlots((prev) => {
        const next = [...prev];
        next[slotNumber - 1] = entry;
        localStorage.setItem(SLOTS_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
      setStatusMessage(`Parti gemt på hukommelsesplads #${slotNumber}`);
    },
    [
      mode,
      elo,
      currentOpening,
      getChess,
      getExportPgnString,
      initialFen,
      moveHistory,
      playerColor,
      playStyle,
      openingBook,
      timeControlId,
    ]
  );

  const loadGameFromSlot = useCallback(
    (slotNumber: number): boolean => {
      const entry = savedSlots[slotNumber - 1];
      if (!entry) return false;
      soundEngine.playButtonBeep();
      leaveOnlineRoom();

      gameSessionIdRef.current++;
      stockfishEngine.cancelAllPending();

      const startFen = entry.initialFen || DEFAULT_START_FEN;
      const rebuilt = new Chess(startFen);
      try {
        if (entry.moveHistory && entry.moveHistory.length > 0) {
          for (const m of entry.moveHistory) {
            rebuilt.move({ from: m.from, to: m.to, promotion: m.promotion });
          }
        } else {
          rebuilt.load(entry.fen);
        }
      } catch {
        rebuilt.load(entry.fen);
      }

      const tcId = entry.timeControlId || 'none';
      const tc =
        TIME_CONTROL_PRESETS.find((t) => t.id === tcId) ?? TIME_CONTROL_PRESETS[0];

      chessRef.current = rebuilt;
      setMode(entry.mode);
      setActivePuzzle(null);
      setPlayerColor(entry.playerColor);
      setElo(entry.elo);
      setPlayStyle(entry.playStyle);
      setOpeningBook(entry.openingBook);
      setTimeControlId(tcId);
      setWhiteTimeMs(tc.initialSeconds * 1000);
      setBlackTimeMs(tc.initialSeconds * 1000);
      setCustomTermination(null);
      setBoardFlipped(entry.mode === 'ai' && entry.playerColor === 'b');

      const loadedFen = rebuilt.fen();
      setInitialFen(startFen);
      setFen(loadedFen);
      setMoveHistory(entry.moveHistory ?? []);
      setViewPly(null);
      setSelectedSquare(null);
      setPendingPromotion(null);
      setHintData(null);
      setBlunderWarning(null);
      setIsAiThinking(false);
      setStatusMessage(`Indlæste plads #${slotNumber}: ${entry.title}`);

      if (entry.mode === 'ai' && !rebuilt.isGameOver() && rebuilt.turn() !== entry.playerColor) {
        triggerAiTurnIfNeeded(loadedFen, entry.moveHistory ?? [], gameSessionIdRef.current, {
          mode: entry.mode,
          playerColor: entry.playerColor,
          elo: entry.elo,
          playStyle: entry.playStyle,
          openingBook: entry.openingBook,
          incrementSec: tc.incrementSeconds,
        });
      }

      return true;
    },
    [savedSlots, leaveOnlineRoom, triggerAiTurnIfNeeded]
  );

  const deleteSavedSlot = useCallback((slotNumber: number) => {
    soundEngine.playButtonBeep();
    setSavedSlots((prev) => {
      const next = [...prev];
      next[slotNumber - 1] = null;
      localStorage.setItem(SLOTS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // Online In-Game Actions (Draw, Resign, Rematch)
  const handleOnlineOfferDraw = useCallback(async () => {
    if (mode !== 'online' || !onlineRoom) return;
    soundEngine.playButtonBeep();
    await offerOnlineDraw(onlineRoom.roomCode, playerColor);
    setStatusMessage('Remistilbud sendt til modstanderen...');
  }, [mode, onlineRoom, playerColor]);

  const handleOnlineRespondDraw = useCallback(
    async (accept: boolean) => {
      if (mode !== 'online' || !onlineRoom) return;
      soundEngine.playButtonBeep();
      await respondOnlineDraw(onlineRoom.roomCode, accept);
    },
    [mode, onlineRoom]
  );

  const handleOnlineResign = useCallback(async () => {
    if (mode !== 'online' || !onlineRoom) return;
    soundEngine.playGameOver('loss');
    await resignOnlineRoom(onlineRoom.roomCode, playerColor);
  }, [mode, onlineRoom, playerColor]);

  const handleOnlineRematch = useCallback(async () => {
    if (mode !== 'online' || !onlineRoom) return;
    soundEngine.playButtonBeep();
    await requestOrStartOnlineRematch(onlineRoom, playerColor);
    setStatusMessage('Revanche-ønske sendt...');
  }, [mode, onlineRoom, playerColor]);

  const flipBoard = useCallback(() => {
    soundEngine.playButtonBeep();
    setBoardFlipped((prev) => !prev);
  }, []);

  const toggleSound = useCallback(() => {
    const next = soundEngine.toggle();
    setSoundEnabled(next);
  }, []);

  const visibleLastMove = useMemo(() => {
    const effectivePly = viewPly === null ? moveHistory.length : viewPly;
    if (effectivePly <= 0) return null;
    return moveHistory[effectivePly - 1] ?? null;
  }, [viewPly, moveHistory]);

  return {
    // Config & Modes
    mode,
    playerColor,
    elo,
    setElo,
    playStyle,
    setPlayStyle,
    openingBook,
    setOpeningBook,
    boardTheme,
    setBoardTheme,
    boardFlipped,
    flipBoard,

    // Clock
    timeControlId,
    activeTimePreset,
    isClockEnabled,
    whiteTimeMs,
    blackTimeMs,

    // Learning & Audio
    isCoachAllowedInCurrentGame,
    showLegalMoves,
    setShowLegalMoves,
    coachWarnBlunders,
    setCoachWarnBlunders,
    soundEnabled,
    toggleSound,

    // Board, History & Stepper
    initialFen,
    fen,
    displayedFen,
    viewPly,
    isViewingHistory,
    goToPly,
    continueFromViewedPositionAgainstAi,
    gameState,
    moveHistory,
    lastMove: visibleLastMove,
    selectedSquare,
    setSelectedSquare,
    legalMovesForSelected,
    pendingPromotion,
    materialInfo,
    currentOpening,

    // Engine & Coach
    isAiThinking,
    isHintLoading,
    hintData,
    blunderWarning,
    ignoreBlunderAndContinue,
    evalCpWhite,
    mateWhite,
    statusMessage,

    // Puzzles (Træningsopgaver)
    puzzleCategory,
    activePuzzle,
    puzzleStatus,
    puzzleProgress,
    startPuzzleTraining,
    nextPuzzle,
    retryCurrentPuzzle,

    // Firebase Online Multiplayer
    localIdentity,
    onlineRoom,
    hostOnlineGame,
    joinOnlineGame,
    leaveOnlineRoom,
    handleOnlineOfferDraw,
    handleOnlineRespondDraw,
    handleOnlineResign,
    handleOnlineRematch,

    // PGN / FEN Tools
    getExportPgnString,
    exportDownloadPgn,
    importPgnOrFenGame,

    // Core Actions
    handleSquareClick,
    executeMove,
    completePromotion,
    cancelPromotion,
    requestHint,
    undoMove,
    startNewGame,

    // 12 Memory Slots
    savedSlots,
    saveGameToSlot,
    loadGameFromSlot,
    deleteSavedSlot,
  };
}
