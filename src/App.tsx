import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Crown,
  Globe,
  GraduationCap,
  Lightbulb,
  PlusCircle,
  SlidersHorizontal,
} from 'lucide-react';
import { Board } from './components/Board';
import { ComputerDisplay } from './components/ComputerDisplay';
import { GameOverModal } from './components/GameOverModal';
import { MobileDrawer } from './components/MobileDrawer';
import { MoveStrip } from './components/MoveStrip';
import { NewGameModal } from './components/NewGameModal';
import { OnlineModal } from './components/OnlineModal';
import { PgnModal } from './components/PgnModal';
import { PlayerBar } from './components/PlayerBar';
import { PuzzleModal } from './components/PuzzleModal';
import { SaveLoadModal } from './components/SaveLoadModal';
import { Sidebar } from './components/Sidebar';
import { useChessGame } from './hooks/useChessGame';
import { PLAY_STYLES_META } from './types/chess';
import { toDanishSan } from './utils/notation';

function getRoomCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const code = params.get('room');
  return code ? code.trim().toUpperCase() : null;
}

export function App() {
  const game = useChessGame();

  const [initialUrlRoom] = useState<string | null>(getRoomCodeFromUrl);
  const [showNewGameModal, setShowNewGameModal] = useState(false);
  const [showOnlineModal, setShowOnlineModal] = useState(() => Boolean(initialUrlRoom));
  const [showPuzzleModal, setShowPuzzleModal] = useState(false);
  const [showPgnModal, setShowPgnModal] = useState(false);
  const [showSaveLoadModal, setShowSaveLoadModal] = useState(false);
  const [showMobileDrawer, setShowMobileDrawer] = useState(false);
  const [dismissedGameOverKey, setDismissedGameOverKey] = useState<string | null>(null);
  const [nowTs, setNowTs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (game.mode !== 'online') return;
    const id = setInterval(() => setNowTs(Date.now()), 10000);
    return () => clearInterval(id);
  }, [game.mode]);

  const topColor = game.boardFlipped ? 'w' : 'b';
  const bottomColor = game.boardFlipped ? 'b' : 'w';

  const getPlayerMeta = (color: 'w' | 'b') => {
    const isAiPlayer = game.mode === 'ai' && color !== game.playerColor;

    let label = color === 'w' ? 'Hvid spiller' : 'Sort spiller';
    let sublabel = color === 'w' ? 'Hvide brikker' : 'Sorte brikker';
    let isOnlineConnected: boolean | null = null;

    if (game.mode === 'ai') {
      if (isAiPlayer) {
        label = `ChessGenius Pro (${game.elo})`;
        sublabel = `Stil: ${PLAY_STYLES_META[game.playStyle].label}`;
      } else {
        label = `Dig (${color === 'w' ? 'Hvid' : 'Sort'})`;
        sublabel = 'Spiller';
      }
    } else if (game.mode === 'puzzle' && game.activePuzzle) {
      if (color === game.playerColor) {
        label = `Dig (${color === 'w' ? 'Hvid' : 'Sort'})`;
        sublabel = `Taktik-ELO: ${game.puzzleProgress.rating}`;
      } else {
        label = `Opgave (${game.activePuzzle.elo} ELO)`;
        sublabel = game.activePuzzle.motifDa;
      }
    } else if (game.mode === 'online' && game.onlineRoom) {
      const room = game.onlineRoom;
      const isWhiteSeat = color === 'w';
      const seatPlayerId = isWhiteSeat ? room.whitePlayerId : room.blackPlayerId;
      const isHostSeat = seatPlayerId === room.hostId;
      const seatName = seatPlayerId
        ? isHostSeat
          ? room.hostName
          : room.guestName || 'Gæst'
        : 'Venter på modstander...';

      const isMe = seatPlayerId === game.localIdentity.playerId;
      label = isMe ? `${seatName} (Dig)` : seatName;
      sublabel = isWhiteSeat ? 'Hvid • Online' : 'Sort • Online';

      if (!isMe && seatPlayerId) {
        const lastSeen = isHostSeat ? room.hostLastSeen : room.guestLastSeen;
        isOnlineConnected = Boolean(lastSeen && nowTs - lastSeen < 45000);
      }
    }

    const capturedPieces =
      color === 'w'
        ? game.materialInfo.capturedByWhite
        : game.materialInfo.capturedByBlack;

    const capturedPiecesColor = color === 'w' ? 'b' : 'w';
    const materialAdvantage =
      color === 'w' ? game.materialInfo.diffWhite : -game.materialInfo.diffWhite;

    const clockMs = game.isClockEnabled
      ? color === 'w'
        ? game.whiteTimeMs
        : game.blackTimeMs
      : null;

    return {
      label,
      sublabel,
      color,
      isAi: isAiPlayer,
      isActiveTurn:
        !game.gameState.isGameOver &&
        !game.isViewingHistory &&
        (game.mode !== 'online' || game.onlineRoom?.status === 'playing') &&
        game.gameState.turn === color,
      isThinking: isAiPlayer && game.isAiThinking,
      capturedPieces,
      capturedPiecesColor: capturedPiecesColor as 'w' | 'b',
      materialAdvantage,
      clockMs,
      isOnlineConnected,
    };
  };

  const topPlayer = getPlayerMeta(topColor);
  const bottomPlayer = getPlayerMeta(bottomColor);

  const savedCount = game.savedSlots.filter(Boolean).length;

  const isBoardInteractive =
    !game.isViewingHistory &&
    !game.isAiThinking &&
    !game.blunderWarning &&
    (game.mode === 'puzzle'
      ? game.puzzleStatus !== 'solved' && game.gameState.turn === game.playerColor
      : !game.gameState.isGameOver &&
        (game.mode === 'pass' ||
          (game.mode === 'ai' && game.gameState.turn === game.playerColor) ||
          (game.mode === 'online' &&
            game.onlineRoom?.status === 'playing' &&
            game.gameState.turn === game.playerColor)));

  const canRequestHint =
    !game.isViewingHistory &&
    !game.isAiThinking &&
    !game.blunderWarning &&
    (game.mode === 'puzzle'
      ? game.puzzleStatus !== 'solved'
      : game.isCoachAllowedInCurrentGame &&
        !game.gameState.isGameOver &&
        (game.mode === 'pass' || game.gameState.turn === game.playerColor));

  const gameOverUniqueKey = `${game.fen}_${game.gameState.status}`;

  return (
    <div className="h-[100dvh] w-screen overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-zinc-950 text-slate-100 flex flex-col safe-area-pad">
      {/* Compact Top Header */}
      <header className="h-9 sm:h-11 landscape:max-lg:max-h-[500px]:hidden px-3 sm:px-6 border-b border-slate-800/80 bg-slate-950/70 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-md bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-400 shrink-0">
            <Crown className="w-3.5 h-3.5" />
          </div>
          <span className="font-bold text-xs sm:text-sm tracking-tight text-slate-100 truncate">
            CHESSGENIUS <span className="text-amber-400">PRO</span>
          </span>
          <span className="hidden md:inline-block text-[11px] text-slate-400 border-l border-slate-700 pl-2 ml-1">
            Dansk Skakcomputer, Taktik & Online
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono-lcd text-slate-400 shrink-0">
          {game.mode === 'online' && game.onlineRoom && (
            <button
              type="button"
              onClick={() => setShowOnlineModal(true)}
              className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30 font-bold cursor-pointer"
            >
              RUM {game.onlineRoom.roomCode}
            </button>
          )}
          {game.gameState.inCheck && !game.gameState.isGameOver ? (
            <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/40 font-bold animate-pulse">
              SKAK!
            </span>
          ) : (
            <span>
              Træk {Math.floor(game.moveHistory.length / 2) + 1} •{' '}
              {game.gameState.turn === 'w' ? 'Hvid' : 'Sort'}
            </span>
          )}
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <main className="flex-1 min-h-0 w-full max-w-7xl mx-auto px-2 sm:px-4 py-1.5 sm:py-3 flex flex-col lg:flex-row landscape:max-lg:flex-row items-center lg:items-stretch justify-between lg:justify-center gap-1.5 sm:gap-3 lg:gap-6">
        {/* Mobile-only Compact LCD Strip */}
        <div className="w-full board-responsive-box md:hidden landscape:hidden">
          <ComputerDisplay
            compact
            mode={game.mode}
            elo={game.elo}
            playStyle={game.playStyle}
            openingBook={game.openingBook}
            currentOpening={game.currentOpening}
            statusMessage={game.statusMessage}
            isAiThinking={game.isAiThinking}
            evalCpWhite={game.evalCpWhite}
            mateWhite={game.mateWhite}
            blunderWarning={game.blunderWarning}
            activePuzzle={game.activePuzzle}
            puzzleProgress={game.puzzleProgress}
            onlineRoom={game.onlineRoom}
            onUndoBlunder={() => game.undoMove(true)}
            onIgnoreBlunder={game.ignoreBlunderAndContinue}
          />
        </div>

        {/* Center Board Column */}
        <div className="flex flex-col items-center justify-center shrink-0">
          <div className="board-responsive-box flex flex-col gap-1 sm:gap-1.5">
            <PlayerBar {...topPlayer} />

            <Board
              board={game.gameState.board}
              turn={game.gameState.turn}
              mode={game.mode === 'pass' ? 'pass' : 'ai'}
              playerColor={game.playerColor}
              boardTheme={game.boardTheme}
              boardFlipped={game.boardFlipped}
              showLegalMoves={game.showLegalMoves}
              selectedSquare={game.selectedSquare}
              setSelectedSquare={game.setSelectedSquare}
              legalMovesForSelected={game.legalMovesForSelected}
              lastMove={game.lastMove}
              kingInCheckSquare={game.gameState.kingInCheckSquare}
              hintData={game.hintData}
              pendingPromotion={game.pendingPromotion}
              isInteractive={isBoardInteractive}
              evalCpWhite={game.evalCpWhite}
              mateWhite={game.mateWhite}
              onSquareClick={game.handleSquareClick}
              onExecuteMove={game.executeMove}
              onCompletePromotion={game.completePromotion}
              onCancelPromotion={game.cancelPromotion}
            />

            <PlayerBar {...bottomPlayer} />
          </div>
        </div>

        {/* Mobile Portrait Ergonomic Thumb Dock */}
        <div className="w-full board-responsive-box flex flex-col gap-1.5 md:hidden landscape:hidden shrink-0">
          {game.mode === 'puzzle' && game.puzzleStatus === 'solved' ? (
            <button
              type="button"
              onClick={game.nextPuzzle}
              className="flex items-center justify-center gap-2 h-8 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs shadow cursor-pointer"
            >
              <span>Opgave løst! Gå til næste opgave</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <MoveStrip
              moveHistory={game.moveHistory}
              viewPly={game.viewPly}
              onGoToPly={game.goToPly}
              onOpenDrawer={() => setShowMobileDrawer(true)}
            />
          )}

          <div className="grid grid-cols-5 gap-1.5">
            <button
              type="button"
              onClick={() => setShowNewGameModal(true)}
              className="flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl bg-amber-500 active:bg-amber-400 text-slate-950 font-bold text-[11px] shadow cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Nyt</span>
            </button>

            <button
              type="button"
              onClick={() => setShowOnlineModal(true)}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl border text-[11px] font-medium cursor-pointer ${
                game.mode === 'online'
                  ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                  : 'bg-slate-800 border-slate-700 text-slate-100'
              }`}
            >
              <Globe className="w-4 h-4 text-sky-400" />
              <span>Online</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPuzzleModal(true)}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl border text-[11px] font-medium cursor-pointer ${
                game.mode === 'puzzle'
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                  : 'bg-slate-800 border-slate-700 text-slate-100'
              }`}
            >
              <GraduationCap className="w-4 h-4 text-emerald-400" />
              <span>Opgaver</span>
            </button>

            <button
              type="button"
              onClick={game.requestHint}
              disabled={!canRequestHint || game.isHintLoading}
              className="flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl bg-sky-500/20 active:bg-sky-500/30 disabled:opacity-40 text-sky-300 border border-sky-500/40 text-[11px] font-medium cursor-pointer"
            >
              <Lightbulb
                className={`w-4 h-4 ${game.isHintLoading ? 'animate-pulse' : ''}`}
              />
              <span>Forslag</span>
            </button>

            <button
              type="button"
              onClick={() => setShowMobileDrawer(true)}
              className="flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl bg-slate-800 active:bg-slate-700 text-slate-100 border border-slate-700 text-[11px] font-medium cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-amber-400" />
              <span>Mere</span>
            </button>
          </div>
        </div>

        {/* Tablet & Desktop Console */}
        <aside className="hidden md:flex landscape:flex w-full md:max-w-[580px] lg:max-w-none lg:w-[400px] xl:w-[430px] landscape:max-lg:w-[320px] flex-1 min-h-0 flex-col gap-2">
          <ComputerDisplay
            mode={game.mode}
            elo={game.elo}
            playStyle={game.playStyle}
            openingBook={game.openingBook}
            currentOpening={game.currentOpening}
            statusMessage={game.statusMessage}
            isAiThinking={game.isAiThinking}
            evalCpWhite={game.evalCpWhite}
            mateWhite={game.mateWhite}
            blunderWarning={game.blunderWarning}
            activePuzzle={game.activePuzzle}
            puzzleProgress={game.puzzleProgress}
            onlineRoom={game.onlineRoom}
            onUndoBlunder={() => game.undoMove(true)}
            onIgnoreBlunder={game.ignoreBlunderAndContinue}
          />

          <div className="flex-1 min-h-0">
            <Sidebar
              mode={game.mode}
              playerColor={game.playerColor}
              moveHistory={game.moveHistory}
              viewPly={game.viewPly}
              isViewingHistory={game.isViewingHistory}
              canUndo={
                game.mode === 'puzzle'
                  ? true
                  : game.mode !== 'online' && game.moveHistory.length > 0
              }
              canHint={canRequestHint}
              isHintLoading={game.isHintLoading}
              isCoachAllowed={game.isCoachAllowedInCurrentGame}
              soundEnabled={game.soundEnabled}
              showLegalMoves={game.showLegalMoves}
              coachWarnBlunders={game.coachWarnBlunders}
              boardTheme={game.boardTheme}
              savedCount={savedCount}
              puzzleStatus={game.puzzleStatus}
              onlineRoom={game.onlineRoom}
              onGoToPly={game.goToPly}
              onContinueFromHereAi={game.continueFromViewedPositionAgainstAi}
              onOpenNewGame={() => setShowNewGameModal(true)}
              onOpenOnline={() => setShowOnlineModal(true)}
              onOpenPuzzles={() => setShowPuzzleModal(true)}
              onOpenPgn={() => setShowPgnModal(true)}
              onUndo={() => game.undoMove(false)}
              onFlipBoard={game.flipBoard}
              onToggleSound={game.toggleSound}
              onRequestHint={game.requestHint}
              onOpenSaveLoad={() => setShowSaveLoadModal(true)}
              onToggleShowLegal={() => game.setShowLegalMoves((v) => !v)}
              onToggleCoachWarn={() => game.setCoachWarnBlunders((v) => !v)}
              onChangeBoardTheme={game.setBoardTheme}
              onNextPuzzle={game.nextPuzzle}
              onRetryPuzzle={game.retryCurrentPuzzle}
              onOnlineOfferDraw={game.handleOnlineOfferDraw}
              onOnlineRespondDraw={game.handleOnlineRespondDraw}
              onOnlineResign={game.handleOnlineResign}
            />
          </div>
        </aside>
      </main>

      {/* Mobile / Tablet Floating Blunder Warning Toast */}
      {game.blunderWarning && (
        <div className="lg:hidden fixed inset-x-3 bottom-20 z-40 mx-auto max-w-md rounded-2xl bg-slate-900/95 border-2 border-amber-500/80 p-3.5 text-xs text-amber-100 shadow-2xl backdrop-blur-md">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="font-bold text-amber-200">{game.blunderWarning.reasonDa}</p>
              {game.blunderWarning.betterMove && (
                <p className="text-amber-300/95 mt-0.5">
                  Bedre træk:{' '}
                  <span className="font-mono-lcd font-bold underline">
                    {toDanishSan(game.blunderWarning.betterMove.san)}
                  </span>
                </p>
              )}
              <div className="grid grid-cols-2 gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => game.undoMove(true)}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-500 text-slate-950 font-bold cursor-pointer"
                >
                  Fortryd træk
                </button>
                <button
                  type="button"
                  onClick={game.ignoreBlunderAndContinue}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-800 text-slate-200 border border-slate-600 font-semibold cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Spil alligevel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Incoming Draw Offer Toast */}
      {game.mode === 'online' &&
        game.onlineRoom?.drawOfferBy &&
        game.onlineRoom.drawOfferBy !== game.playerColor && (
          <div className="md:hidden fixed inset-x-3 top-12 z-40 mx-auto max-w-md rounded-xl bg-slate-900/95 border-2 border-amber-400 p-3 text-xs text-amber-100 shadow-2xl flex items-center justify-between gap-2">
            <span className="font-bold">Modstanderen tilbyder remis!</span>
            <div className="flex gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => game.handleOnlineRespondDraw(true)}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold cursor-pointer"
              >
                Acceptér
              </button>
              <button
                type="button"
                onClick={() => game.handleOnlineRespondDraw(false)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer"
              >
                Afslå
              </button>
            </div>
          </div>
        )}

      {/* Mobile Drawer */}
      {showMobileDrawer && (
        <MobileDrawer
          mode={game.mode}
          moveHistory={game.moveHistory}
          viewPly={game.viewPly}
          isViewingHistory={game.isViewingHistory}
          isCoachAllowed={game.isCoachAllowedInCurrentGame}
          soundEnabled={game.soundEnabled}
          showLegalMoves={game.showLegalMoves}
          coachWarnBlunders={game.coachWarnBlunders}
          boardTheme={game.boardTheme}
          savedCount={savedCount}
          onGoToPly={game.goToPly}
          onContinueFromHereAi={game.continueFromViewedPositionAgainstAi}
          onOpenPgn={() => setShowPgnModal(true)}
          onOpenSaveLoad={() => setShowSaveLoadModal(true)}
          onToggleSound={game.toggleSound}
          onToggleShowLegal={() => game.setShowLegalMoves((v) => !v)}
          onToggleCoachWarn={() => game.setCoachWarnBlunders((v) => !v)}
          onFlipBoard={game.flipBoard}
          onChangeBoardTheme={game.setBoardTheme}
          onOnlineOfferDraw={game.handleOnlineOfferDraw}
          onOnlineResign={game.handleOnlineResign}
          onClose={() => setShowMobileDrawer(false)}
        />
      )}

      {/* Modals */}
      {showNewGameModal && (
        <NewGameModal
          initialMode={game.mode === 'pass' ? 'pass' : 'ai'}
          initialElo={game.elo}
          initialPlayStyle={game.playStyle}
          initialOpeningBook={game.openingBook}
          initialTimeControlId={game.timeControlId}
          onStart={(cfg) => game.startNewGame(cfg)}
          onClose={() => setShowNewGameModal(false)}
        />
      )}

      {showOnlineModal && (
        <OnlineModal
          initialRoomCodeFromUrl={initialUrlRoom}
          activeOnlineRoom={game.onlineRoom}
          onHostRoom={game.hostOnlineGame}
          onJoinRoom={game.joinOnlineGame}
          onClose={() => setShowOnlineModal(false)}
        />
      )}

      {showPuzzleModal && (
        <PuzzleModal
          currentCategory={game.puzzleCategory}
          progress={game.puzzleProgress}
          onStartPuzzle={game.startPuzzleTraining}
          onClose={() => setShowPuzzleModal(false)}
        />
      )}

      {showPgnModal && (
        <PgnModal
          pgnText={game.getExportPgnString()}
          currentFen={game.displayedFen}
          onDownloadPgn={game.exportDownloadPgn}
          onImportPgnOrFen={game.importPgnOrFenGame}
          onClose={() => setShowPgnModal(false)}
        />
      )}

      {showSaveLoadModal && (
        <SaveLoadModal
          slots={game.savedSlots}
          currentFen={game.displayedFen}
          currentMovesCount={game.moveHistory.length}
          onSaveSlot={(slot) => game.saveGameToSlot(slot)}
          onLoadSlot={(slot) => game.loadGameFromSlot(slot)}
          onDeleteSlot={(slot) => game.deleteSavedSlot(slot)}
          onClose={() => setShowSaveLoadModal(false)}
        />
      )}

      {game.gameState.isGameOver && dismissedGameOverKey !== gameOverUniqueKey && (
        <GameOverModal
          status={game.gameState.status}
          winner={game.gameState.winner}
          mode={game.mode}
          playerColor={game.playerColor}
          movesCount={game.moveHistory.length}
          openingName={game.currentOpening?.nameDa}
          onlineRoom={game.onlineRoom}
          onQuickRematch={() => {
            if (game.mode === 'online') {
              game.handleOnlineRematch();
            } else {
              game.startNewGame({
                mode: game.mode === 'pass' ? 'pass' : 'ai',
                playerColorChoice: game.playerColor,
                elo: game.elo,
                playStyle: game.playStyle,
                openingBook: game.openingBook,
                timeControlId: game.timeControlId,
              });
            }
          }}
          onDownloadPgn={game.exportDownloadPgn}
          onOpenNewGameSetup={() => {
            setDismissedGameOverKey(gameOverUniqueKey);
            setShowNewGameModal(true);
          }}
          onDismiss={() => setDismissedGameOverKey(gameOverUniqueKey)}
        />
      )}
    </div>
  );
}

export default App;
