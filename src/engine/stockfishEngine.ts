import { Chess, type Square } from 'chess.js';
import type { PlayStyle } from '../types/chess';
import { pickBookMoveSan, type OpeningBookId } from './openings';

export interface EngineEvalResult {
  bestMoveUci: string | null;
  scoreCpWhite: number | null; // centipawns from White's perspective
  mateWhite: number | null;    // mate in N from White's perspective (+ for White winning, - for Black winning)
  pvUci: string[];
}

interface MultiPvLine {
  multipv: number;
  depth: number;
  scoreCpSide: number | null;
  mateSide: number | null;
  firstMoveUci: string | null;
  pv: string[];
}

type QueuedTask<T> = {
  id: number;
  run: () => Promise<T>;
  resolve: (val: T) => void;
  reject: (err: unknown) => void;
};

class StockfishController {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private messageListeners: Set<(line: string) => void> = new Set();
  private taskQueue: QueuedTask<unknown>[] = [];
  private isProcessing = false;
  private nextTaskId = 1;
  private activeEpoch = 0;

  private ensureWorker(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;

    this.readyPromise = new Promise<void>((resolve, reject) => {
      try {
        const baseUrl = import.meta.env.BASE_URL || '/';
        const workerPath = `${baseUrl.endsWith('/') ? baseUrl : baseUrl + '/'}stockfish/stockfish-19-lite-single.js`;
        const worker = new Worker(workerPath);
        this.worker = worker;

        worker.onmessage = (ev: MessageEvent) => {
          const line = typeof ev.data === 'string' ? ev.data.trim() : String(ev.data).trim();
          if (!line) return;
          for (const listener of Array.from(this.messageListeners)) {
            listener(line);
          }
        };

        worker.onerror = (err) => {
          console.error('Stockfish Worker fejl:', err);
          reject(err);
        };

        const onUciOk = (line: string) => {
          if (line === 'uciok') {
            this.messageListeners.delete(onUciOk);
            this.sendRaw('setoption name Hash value 16');
            this.sendRaw('isready');
            const onReadyOk = (l2: string) => {
              if (l2 === 'readyok') {
                this.messageListeners.delete(onReadyOk);
                resolve();
              }
            };
            this.messageListeners.add(onReadyOk);
          }
        };

        this.messageListeners.add(onUciOk);
        this.sendRaw('uci');
      } catch (e) {
        reject(e);
      }
    });

    return this.readyPromise;
  }

  private sendRaw(cmd: string): void {
    this.worker?.postMessage(cmd);
  }

  private waitReady(): Promise<void> {
    return new Promise((resolve) => {
      const listener = (line: string) => {
        if (line === 'readyok') {
          this.messageListeners.delete(listener);
          resolve();
        }
      };
      this.messageListeners.add(listener);
      this.sendRaw('isready');
    });
  }

  public cancelAllPending(): void {
    this.activeEpoch++;
    this.taskQueue = [];
    if (this.worker) {
      this.sendRaw('stop');
    }
  }

  public getEpoch(): number {
    return this.activeEpoch;
  }

  private enqueue<T>(run: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.taskQueue.push({
        id: this.nextTaskId++,
        run: run as () => Promise<unknown>,
        resolve: resolve as (val: unknown) => void,
        reject,
      });
      this.processNext();
    });
  }

  private async processNext(): Promise<void> {
    if (this.isProcessing || this.taskQueue.length === 0) return;
    this.isProcessing = true;
    const task = this.taskQueue.shift()!;
    try {
      await this.ensureWorker();
      const result = await task.run();
      task.resolve(result);
    } catch (err) {
      task.reject(err);
    } finally {
      this.isProcessing = false;
      this.processNext();
    }
  }

  /**
   * Full-strength coach evaluation of a given FEN position.
   * Returns centipawn score and mate from White's perspective, plus best UCI move.
   */
  public evaluatePosition(fen: string, depth: number = 10): Promise<EngineEvalResult> {
    const chess = new Chess(fen);
    if (chess.isGameOver()) {
      if (chess.isCheckmate()) {
        const winnerIsWhite = chess.turn() === 'b';
        return Promise.resolve({
          bestMoveUci: null,
          scoreCpWhite: winnerIsWhite ? 10000 : -10000,
          mateWhite: winnerIsWhite ? 0 : 0,
          pvUci: [],
        });
      }
      return Promise.resolve({
        bestMoveUci: null,
        scoreCpWhite: 0,
        mateWhite: null,
        pvUci: [],
      });
    }

    const sideToMove = chess.turn(); // 'w' or 'b'
    const perspectiveSign = sideToMove === 'w' ? 1 : -1;

    return this.enqueue<EngineEvalResult>(async () => {
      this.sendRaw('setoption name MultiPV value 1');
      this.sendRaw('setoption name UCI_LimitStrength value false');
      this.sendRaw('setoption name Skill Level value 20');
      await this.waitReady();

      return new Promise<EngineEvalResult>((resolve) => {
        let latestCpSide: number | null = 0;
        let latestMateSide: number | null = null;
        let latestPv: string[] = [];

        const listener = (line: string) => {
          if (line.startsWith('info ') && line.includes(' score ')) {
            const mateMatch = line.match(/\bscore mate (-?\d+)/);
            const cpMatch = line.match(/\bscore cp (-?\d+)/);
            const pvMatch = line.match(/\bpv (.+)$/);

            if (mateMatch) {
              latestMateSide = parseInt(mateMatch[1], 10);
              latestCpSide = latestMateSide > 0 ? 9900 : -9900;
            } else if (cpMatch) {
              latestCpSide = parseInt(cpMatch[1], 10);
              latestMateSide = null;
            }
            if (pvMatch) {
              latestPv = pvMatch[1].trim().split(/\s+/);
            }
          } else if (line.startsWith('bestmove ')) {
            this.messageListeners.delete(listener);
            const match = line.match(/^bestmove (\S+)/);
            const bestMoveUci = match && match[1] !== '(none)' ? match[1] : null;
            resolve({
              bestMoveUci,
              scoreCpWhite: latestCpSide !== null ? latestCpSide * perspectiveSign : null,
              mateWhite: latestMateSide !== null ? latestMateSide * perspectiveSign : null,
              pvUci: latestPv,
            });
          }
        };

        this.messageListeners.add(listener);
        this.sendRaw(`position fen ${fen}`);
        this.sendRaw(`go depth ${depth}`);
      });
    });
  }

  /**
   * Computes an AI move tailored to ELO (600..2200), PlayStyle, and OpeningBook.
   */
  public async computeAiMove(params: {
    fen: string;
    moveHistorySan: string[];
    elo: number;
    playStyle: PlayStyle;
    openingBook: OpeningBookId;
  }): Promise<{ moveUci: string; fromBook: boolean; evalWhiteCp: number | null; mateWhite: number | null }> {
    const { fen, moveHistorySan, elo, playStyle, openingBook } = params;
    const chess = new Chess(fen);
    const legalVerbose = chess.moves({ verbose: true });
    if (legalVerbose.length === 0) {
      throw new Error('Ingen lovlige træk tilgængelige');
    }

    // 1. Check Opening Book if enabled (higher probability at higher ELO, slight chance of leaving book early at novice ELO)
    const bookUsageChance = elo < 800 ? 0.55 : elo < 1200 ? 0.8 : 0.96;
    if (openingBook !== 'none' && Math.random() < bookUsageChance) {
      const legalSans = legalVerbose.map((m) => m.san);
      const bookSan = pickBookMoveSan(openingBook, moveHistorySan, legalSans);
      if (bookSan) {
        const matched = legalVerbose.find((m) => m.san === bookSan);
        if (matched) {
          const uci = `${matched.from}${matched.to}${matched.promotion ?? ''}`;
          return {
            moveUci: uci,
            fromBook: true,
            evalWhiteCp: null,
            mateWhite: null,
          };
        }
      }
    }

    const sideSign = chess.turn() === 'w' ? 1 : -1;

    // 2. Calibrate UCI parameters for authentic 600 - 2200 ELO & PlayStyle
    const clampedElo = Math.max(600, Math.min(2200, elo));
    const useMultiPv = clampedElo < 1550 || playStyle !== 'balanced';
    const multiPvCount = clampedElo < 950 ? 5 : clampedElo < 1400 ? 4 : playStyle !== 'balanced' ? 3 : 1;

    // Skill Level 0..20
    const skillLevel = Math.max(0, Math.min(20, Math.round(((clampedElo - 600) / 1600) * 20)));
    // Depth 2..14
    const targetDepth =
      clampedElo < 750
        ? 2
        : clampedElo < 950
        ? 3
        : clampedElo < 1200
        ? 5
        : clampedElo < 1450
        ? 7
        : clampedElo < 1750
        ? 9
        : clampedElo < 2000
        ? 11
        : 14;

    return this.enqueue(async () => {
      this.sendRaw(`setoption name MultiPV value ${useMultiPv ? multiPvCount : 1}`);
      if (clampedElo >= 1320) {
        this.sendRaw('setoption name UCI_LimitStrength value true');
        this.sendRaw(`setoption name UCI_Elo value ${clampedElo}`);
      } else {
        this.sendRaw('setoption name UCI_LimitStrength value false');
      }
      this.sendRaw(`setoption name Skill Level value ${skillLevel}`);
      await this.waitReady();

      return new Promise<{
        moveUci: string;
        fromBook: boolean;
        evalWhiteCp: number | null;
        mateWhite: number | null;
      }>((resolve) => {
        const pvMap = new Map<number, MultiPvLine>();

        const listener = (line: string) => {
          if (line.startsWith('info ') && line.includes(' score ') && line.includes(' pv ')) {
            const depthMatch = line.match(/\bdepth (\d+)/);
            const mpvMatch = line.match(/\bmultipv (\d+)/);
            const mateMatch = line.match(/\bscore mate (-?\d+)/);
            const cpMatch = line.match(/\bscore cp (-?\d+)/);
            const pvMatch = line.match(/\bpv (.+)$/);

            const mpv = mpvMatch ? parseInt(mpvMatch[1], 10) : 1;
            const depth = depthMatch ? parseInt(depthMatch[1], 10) : 1;
            const pv = pvMatch ? pvMatch[1].trim().split(/\s+/) : [];
            const firstMoveUci = pv[0] ?? null;

            let scoreCpSide: number | null = null;
            let mateSide: number | null = null;
            if (mateMatch) {
              mateSide = parseInt(mateMatch[1], 10);
              scoreCpSide = mateSide > 0 ? 9500 - mateSide * 10 : -9500 - mateSide * 10;
            } else if (cpMatch) {
              scoreCpSide = parseInt(cpMatch[1], 10);
            }

            if (firstMoveUci) {
              const prev = pvMap.get(mpv);
              if (!prev || depth >= prev.depth) {
                pvMap.set(mpv, {
                  multipv: mpv,
                  depth,
                  scoreCpSide,
                  mateSide,
                  firstMoveUci,
                  pv,
                });
              }
            }
          } else if (line.startsWith('bestmove ')) {
            this.messageListeners.delete(listener);
            const match = line.match(/^bestmove (\S+)/);
            const engineBest = match && match[1] !== '(none)' ? match[1] : legalVerbose[0].lan;

            const candidates = Array.from(pvMap.values()).sort((a, b) => a.multipv - b.multipv);
            const topLine = candidates[0];
            const evalWhiteCp =
              topLine && topLine.scoreCpSide !== null ? topLine.scoreCpSide * sideSign : null;
            const mateWhite =
              topLine && topLine.mateSide !== null ? topLine.mateSide * sideSign : null;

            const chosenUci = this.selectStyledMove(
              chess,
              engineBest,
              candidates,
              clampedElo,
              playStyle
            );

            resolve({
              moveUci: chosenUci,
              fromBook: false,
              evalWhiteCp,
              mateWhite,
            });
          }
        };

        this.messageListeners.add(listener);
        this.sendRaw(`position fen ${fen}`);
        this.sendRaw(`go depth ${targetDepth}`);
      });
    });
  }

  private selectStyledMove(
    chess: Chess,
    engineBestUci: string,
    candidates: MultiPvLine[],
    elo: number,
    playStyle: PlayStyle
  ): string {
    if (candidates.length <= 1) return engineBestUci;
    const bestScore = candidates[0].scoreCpSide ?? 0;

    // Always play immediate forced mate if ELO >= 1000
    if (candidates[0].mateSide !== null && candidates[0].mateSide > 0 && elo >= 1000) {
      return candidates[0].firstMoveUci ?? engineBestUci;
    }

    // Allowable centipawn tolerance window based on ELO & PlayStyle
    const maxDropCp =
      elo < 750
        ? 260
        : elo < 950
        ? 180
        : elo < 1200
        ? 110
        : elo < 1500
        ? 65
        : playStyle === 'human'
        ? 35
        : 28;

    const legalMoves = chess.moves({ verbose: true });

    const scoredCandidates = candidates
      .filter((c) => c.firstMoveUci !== null)
      .map((c) => {
        const rawScore = c.scoreCpSide ?? bestScore;
        const drop = bestScore - rawScore;
        const moveObj = legalMoves.find(
          (m) => `${m.from}${m.to}${m.promotion ?? ''}` === c.firstMoveUci
        );

        let styleBonus = 0;
        if (moveObj) {
          if (playStyle === 'aggressive') {
            if (moveObj.captured) styleBonus += 22;
            if (moveObj.san.includes('+')) styleBonus += 26;
            if (['e4', 'd4', 'e5', 'd5', 'f4', 'f5', 'g4', 'g5', 'h4', 'h5'].includes(moveObj.to)) {
              styleBonus += 12;
            }
          } else if (playStyle === 'positional') {
            if (moveObj.san === 'O-O' || moveObj.san === 'O-O-O') styleBonus += 25;
            if (['c4', 'd4', 'e4', 'c5', 'd5', 'e5', 'c3', 'd3', 'e3', 'c6', 'd6', 'e6'].includes(moveObj.to)) {
              styleBonus += 14;
            }
            if (!moveObj.captured && ['n', 'b'].includes(moveObj.piece)) {
              styleBonus += 10;
            }
          } else if (playStyle === 'human') {
            styleBonus += (Math.random() - 0.5) * 30;
          }
        }

        return {
          uci: c.firstMoveUci!,
          drop,
          adjustedScore: rawScore + styleBonus,
        };
      })
      .filter((item, idx) => idx === 0 || item.drop <= maxDropCp);

    if (scoredCandidates.length === 0) return engineBestUci;

    // Low ELO (< 1150): weighted random choice so beginner levels feel genuinely beatable and fun
    if (elo < 1150 && scoredCandidates.length > 1) {
      const weights = scoredCandidates.map((_, i) => Math.pow(0.68, i));
      const total = weights.reduce((acc, w) => acc + w, 0);
      let r = Math.random() * total;
      for (let i = 0; i < scoredCandidates.length; i++) {
        r -= weights[i];
        if (r <= 0) return scoredCandidates[i].uci;
      }
    }

    // Sort by style-adjusted score
    scoredCandidates.sort((a, b) => b.adjustedScore - a.adjustedScore);
    return scoredCandidates[0].uci;
  }
}

export const stockfishEngine = new StockfishController();

/**
 * Helper to translate a UCI move (e.g. "g1f3" or "e7e8q") into rich Danish Coach feedback!
 */
export function buildDanishCoachExplanation(
  fen: string,
  uciMove: string,
  scoreCpWhite: number | null,
  mateWhite: number | null
): { from: Square; to: Square; san: string; messageDa: string } | null {
  const chess = new Chess(fen);
  const from = uciMove.slice(0, 2) as Square;
  const to = uciMove.slice(2, 4) as Square;
  const promotion = uciMove.length > 4 ? (uciMove[4] as 'q' | 'r' | 'b' | 'n') : undefined;

  let moveResult;
  try {
    moveResult = chess.move({ from, to, promotion });
  } catch {
    return null;
  }
  if (!moveResult) return null;

  const san = moveResult.san;
  const reasons: string[] = [];

  if (san.includes('#')) {
    reasons.push('sætter modstanderen skakmat med det samme!');
  } else if (mateWhite !== null && Math.abs(mateWhite) <= 6) {
    reasons.push(`fører til forceret mat i ${Math.abs(mateWhite)} træk`);
  } else {
    if (san === 'O-O' || san === 'O-O-O') {
      reasons.push('bringer kongen i sikkerhed og aktiverer tårnet');
    } else if (moveResult.captured) {
      const pieceNames: Record<string, string> = {
        p: 'en bonde',
        n: 'en springer',
        b: 'en løber',
        r: 'et tårn',
        q: 'dronningen',
      };
      reasons.push(`slår ${pieceNames[moveResult.captured] ?? 'en brik'} med fordel`);
    } else if (san.includes('+')) {
      reasons.push('giver skak og tvinger modstanderens konge på defensiven');
    } else if (
      ['n', 'b'].includes(moveResult.piece) &&
      ['1', '8'].includes(from[1])
    ) {
      reasons.push('udvikler en let officer aktivt mod centrum');
    } else if (['d4', 'e4', 'd5', 'e5'].includes(to)) {
      reasons.push('tager stærk kontrol over brættets centrum');
    } else if (moveResult.piece === 'r') {
      reasons.push('aktiverer tårnet på en vigtig linje');
    } else {
      reasons.push('forbedrer brikkernes koordination og stilling');
    }
  }

  let evalText = '';
  if (mateWhite !== null && mateWhite !== 0) {
    evalText = ` (Mat i ${Math.abs(mateWhite)})`;
  } else if (scoreCpWhite !== null) {
    const pawns = (scoreCpWhite / 100).toFixed(1);
    const sign = scoreCpWhite > 0 ? '+' : '';
    evalText = ` (${sign}${pawns})`;
  }

  return {
    from,
    to,
    san,
    messageDa: `Bedste træk: ${san}${evalText} — ${reasons.join(', ')}.`,
  };
}
