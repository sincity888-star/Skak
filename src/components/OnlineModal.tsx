import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Copy,
  Globe,
  KeyRound,
  Link2,
  LogIn,
  PlusCircle,
  ShieldCheck,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildRoomShareUrl,
  getLocalPlayerIdentity,
  isFirebaseConfigured,
  saveRuntimeFirebaseConfig,
} from '../services/firebaseMultiplayer';
import {
  TIME_CONTROL_PRESETS,
  type OnlineRoomDoc,
  type PlayerColorChoice,
} from '../types/chess';

interface OnlineModalProps {
  initialRoomCodeFromUrl?: string | null;
  activeOnlineRoom: OnlineRoomDoc | null;
  onHostRoom: (params: {
    playerName: string;
    colorChoice: PlayerColorChoice;
    timeControlId: string;
    allowCoach: boolean;
  }) => Promise<OnlineRoomDoc>;
  onJoinRoom: (roomCode: string, playerName: string) => Promise<OnlineRoomDoc>;
  onClose: () => void;
}

export const OnlineModal: React.FC<OnlineModalProps> = ({
  initialRoomCodeFromUrl,
  activeOnlineRoom,
  onHostRoom,
  onJoinRoom,
  onClose,
}) => {
  const [configured, setConfigured] = useState<boolean>(() => isFirebaseConfigured());
  const [configSnippet, setConfigSnippet] = useState('');
  const [configError, setConfigError] = useState<string | null>(null);

  const identity = getLocalPlayerIdentity();
  const [playerName, setPlayerName] = useState(
    identity.playerName === 'Spiller' ? '' : identity.playerName
  );
  const [tab, setTab] = useState<'create' | 'join'>(
    initialRoomCodeFromUrl ? 'join' : 'create'
  );

  // Create Room Settings
  const [colorChoice, setColorChoice] = useState<PlayerColorChoice>('random');
  const [timeControlId, setTimeControlId] = useState<string>('10+0');
  const [allowCoach, setAllowCoach] = useState<boolean>(false);

  // Join Room State
  const [joinCode, setJoinCode] = useState<string>(initialRoomCodeFromUrl || '');
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdRoom, setCreatedRoom] = useState<OnlineRoomDoc | null>(
    activeOnlineRoom?.status === 'waiting' ? activeOnlineRoom : null
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleSaveFirebaseSnippet = () => {
    setConfigError(null);
    const ok = saveRuntimeFirebaseConfig(configSnippet);
    if (!ok) {
      setConfigError(
        'Kunne ikke finde apiKey og projectId i det indsatte. Kopiér hele const firebaseConfig = { ... } blokken fra Firebase Console.'
      );
      return;
    }
    setConfigured(true);
  };

  const handleCreate = async () => {
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const room = await onHostRoom({
        playerName: playerName.trim() || 'Vært',
        colorChoice,
        timeControlId,
        allowCoach,
      });
      setCreatedRoom(room);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Kunne ikke oprette rum. Tjek Firestore regler i Firebase Console.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleJoin = async () => {
    if (!joinCode.trim()) {
      setErrorMsg('Indtast rumkoden på 6 tegn.');
      return;
    }
    setIsBusy(true);
    setErrorMsg(null);
    try {
      await onJoinRoom(joinCode, playerName.trim() || 'Gæst');
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Kunne ikke deltage i rummet.'
      );
    } finally {
      setIsBusy(false);
    }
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
        className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-400">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-100">
                Online Multiplayer
              </h2>
              <p className="text-xs text-slate-400">
                Spil live mod en ven via rumkode eller direkte link
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-4">
          {!configured ? (
            <div className="space-y-3">
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/40 p-3.5 text-xs text-amber-100 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-amber-300">
                  <KeyRound className="w-4 h-4" />
                  <span>Tilslut dit Firebase-projekt (Cloud Firestore)</span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Indsæt din <code className="text-amber-300">firebaseConfig</code> fra Firebase
                  Console (Project Settings → Your apps → Web app) herunder — eller send den i
                  chatten, så lægger vi den fast ind i <code className="text-amber-300">.env.local</code>.
                </p>
              </div>

              <textarea
                value={configSnippet}
                onChange={(e) => setConfigSnippet(e.target.value)}
                rows={7}
                placeholder={`const firebaseConfig = {\n  apiKey: "AIza...",\n  authDomain: "dit-projekt.firebaseapp.com",\n  projectId: "dit-projekt",\n  ...\n};`}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 font-mono-lcd text-xs text-slate-100 focus:outline-none focus:border-amber-400"
              />

              {configError && (
                <div className="p-2.5 rounded-lg bg-red-950/70 border border-red-500/50 text-xs text-red-200">
                  {configError}
                </div>
              )}

              <button
                type="button"
                onClick={handleSaveFirebaseSnippet}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
              >
                Gem Firebase-forbindelse & fortsæt
              </button>
            </div>
          ) : createdRoom ? (
            /* Waiting Lobby Card after creating room */
            <div className="space-y-4 text-center py-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                Rum oprettet — Venter på din modstander
              </div>

              <div className="rounded-2xl bg-slate-950 border border-slate-800 p-4 space-y-2">
                <div className="text-xs text-slate-400">Del denne 6-tegns rumkode:</div>
                <div className="text-3xl font-mono-lcd font-bold tracking-widest text-amber-400">
                  {createdRoom.roomCode}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(createdRoom.roomCode);
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 1800);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 border border-slate-700 cursor-pointer"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-400" />
                        Kode kopieret!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        Kopiér rumkode
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(buildRoomShareUrl(createdRoom.roomCode));
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 1800);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-4 h-4" />
                        Link kopieret!
                      </>
                    ) : (
                      <>
                        <Link2 className="w-4 h-4" />
                        Kopiér invitationslink
                      </>
                    )}
                  </button>
                </div>
              </div>

              <p className="text-xs text-slate-400">
                Du kan lukke dette vindue — brættet starter automatisk med lyd, så snart din ven
                åbner linket eller indtaster koden!
              </p>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Gå til brættet mens jeg venter
              </button>
            </div>
          ) : (
            <>
              {/* Player Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Dit spillernavn
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Fx Anders eller Magnus..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2 text-xs sm:text-sm text-slate-100 focus:outline-none focus:border-amber-400"
                />
              </div>

              {/* Create vs Join Tabs */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setTab('create')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    tab === 'create'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <PlusCircle className="w-4 h-4" />
                  Opret nyt rum
                </button>
                <button
                  type="button"
                  onClick={() => setTab('join')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    tab === 'join'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <LogIn className="w-4 h-4" />
                  Deltag med kode
                </button>
              </div>

              {tab === 'create' ? (
                <div className="space-y-3.5">
                  {/* Time Control */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Betænkningstid
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                      {TIME_CONTROL_PRESETS.map((tc) => (
                        <button
                          key={tc.id}
                          type="button"
                          onClick={() => setTimeControlId(tc.id)}
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer truncate ${
                            timeControlId === tc.id
                              ? 'bg-sky-500 text-slate-950 border-sky-400 font-bold'
                              : 'bg-slate-800/80 text-slate-300 border-slate-700'
                          }`}
                        >
                          {tc.labelDa}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Color Choice */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Din brikfarve
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'w' as const, label: 'Hvid' },
                        { id: 'random' as const, label: 'Tilfældig', icon: true },
                        { id: 'b' as const, label: 'Sort' },
                      ].map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setColorChoice(c.id)}
                          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                            colorChoice === c.id
                              ? 'bg-slate-800 border-amber-400 text-amber-200'
                              : 'bg-slate-800/40 border-slate-700 text-slate-400'
                          }`}
                        >
                          {c.icon && <Shuffle className="w-3.5 h-3.5 text-amber-400" />}
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Fair Play vs Friendly Coach */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Fair Play & Træner-indstilling
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setAllowCoach(false)}
                        className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                          !allowCoach
                            ? 'bg-emerald-500/15 border-emerald-400 text-slate-100'
                            : 'bg-slate-800/40 border-slate-800 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                          <ShieldCheck className="w-4 h-4" />
                          Fair Play
                        </div>
                        <div className="text-[10px] opacity-80 mt-0.5">
                          Ingen motorforslag eller fejl-advarsel under kampen.
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAllowCoach(true)}
                        className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                          allowCoach
                            ? 'bg-sky-500/15 border-sky-400 text-slate-100'
                            : 'bg-slate-800/40 border-slate-800 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                          <Sparkles className="w-4 h-4" />
                          Læringsrum
                        </div>
                        <div className="text-[10px] opacity-80 mt-0.5">
                          Venskabskamp hvor begge må spørge skaktræneren.
                        </div>
                      </button>
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="p-2.5 rounded-lg bg-red-950/70 border border-red-500/50 text-xs text-red-200">
                      {errorMsg}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleCreate}
                    className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-sm shadow-lg cursor-pointer"
                  >
                    {isBusy ? 'Opretter rum...' : 'Opret rum & få kode'}
                  </button>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Indtast rumkode (6 tegn)
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="FX K7M4P9"
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-4 py-3 font-mono-lcd text-lg tracking-widest text-center uppercase text-amber-300 focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  {errorMsg && (
                    <div className="p-2.5 rounded-lg bg-red-950/70 border border-red-500/50 text-xs text-red-200">
                      {errorMsg}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleJoin}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-sm shadow-lg cursor-pointer"
                  >
                    {isBusy ? 'Tilslutter...' : 'Deltag i kamp'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
};
