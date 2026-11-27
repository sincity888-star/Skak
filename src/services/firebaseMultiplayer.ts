import { getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import {
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  setDoc,
  updateDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import { Chess, type Color } from 'chess.js';
import type {
  GameEndStatus,
  MoveRecord,
  OnlineRoomDoc,
  PlayerColorChoice,
  TimeControlPreset,
} from '../types/chess';

const PLAYER_ID_KEY = 'skak_online_player_id_v1';
const PLAYER_NAME_KEY = 'skak_online_player_name_v1';
const CUSTOM_FIREBASE_CFG_KEY = 'skak_firebase_config_override_v1';
const ROOMS_COLLECTION = 'chess_rooms';
const DEFAULT_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;

export function getLocalPlayerIdentity(): { playerId: string; playerName: string } {
  let playerId = sessionStorage.getItem(PLAYER_ID_KEY);
  if (!playerId) {
    playerId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `p_${Math.random().toString(36).slice(2, 11)}_${Date.now()}`;
    sessionStorage.setItem(PLAYER_ID_KEY, playerId);
  }
  const playerName = localStorage.getItem(PLAYER_NAME_KEY) || 'Spiller';
  return { playerId, playerName };
}

export function saveLocalPlayerName(name: string): void {
  const clean = name.trim() || 'Spiller';
  localStorage.setItem(PLAYER_NAME_KEY, clean);
}

/**
 * Extracts FirebaseOptions from either `.env` variables OR a pasted Firebase Console snippet / JSON!
 */
export function parseFirebaseConfigInput(rawText: string): FirebaseOptions | null {
  const extractField = (field: string): string | undefined => {
    const regex = new RegExp(`["']?${field}["']?\\s*:\\s*["']([^"']+)["']`);
    const match = rawText.match(regex);
    return match ? match[1].trim() : undefined;
  };

  const apiKey = extractField('apiKey');
  const projectId = extractField('projectId');
  if (!apiKey || !projectId) return null;

  return {
    apiKey,
    authDomain: extractField('authDomain') || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: extractField('storageBucket'),
    messagingSenderId: extractField('messagingSenderId'),
    appId: extractField('appId'),
  };
}

const DEFAULT_FIREBASE_CONFIG: FirebaseOptions = {
  apiKey: 'AIzaSyAUP4EmdtP8pzsUEFfXdr7K5r45dB649W4',
  authDomain: 'gen-lang-client-0913151128.firebaseapp.com',
  projectId: 'gen-lang-client-0913151128',
  storageBucket: 'gen-lang-client-0913151128.firebasestorage.app',
  messagingSenderId: '25386529940',
  appId: '1:25386529940:web:f9aa2f93dfb6cc5dcff081',
};

export function getResolvedFirebaseConfig(): FirebaseOptions | null {
  // 1. Check Vite env vars (.env / .env.local)
  const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
  const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;
  if (envApiKey && envProjectId) {
    return {
      apiKey: envApiKey,
      authDomain:
        (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) ||
        `${envProjectId}.firebaseapp.com`,
      projectId: envProjectId,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
      appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
    };
  }

  // 2. Check browser-stored config override (if pasted directly in UI)
  try {
    const stored = localStorage.getItem(CUSTOM_FIREBASE_CFG_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as FirebaseOptions;
      if (parsed.apiKey && parsed.projectId) return parsed;
    }
  } catch {
    // Ignore invalid stored config
  }

  return DEFAULT_FIREBASE_CONFIG;
}

export function saveRuntimeFirebaseConfig(rawSnippet: string): boolean {
  const parsed = parseFirebaseConfigInput(rawSnippet);
  if (!parsed) return false;
  localStorage.setItem(CUSTOM_FIREBASE_CFG_KEY, JSON.stringify(parsed));
  // Reset cached app so new config initializes cleanly
  cachedApp = null;
  cachedDb = null;
  return true;
}

export function isFirebaseConfigured(): boolean {
  return getResolvedFirebaseConfig() !== null;
}

function getDb(): Firestore {
  if (cachedDb) return cachedDb;
  const cfg = getResolvedFirebaseConfig();
  if (!cfg) {
    throw new Error('Firebase er ikke konfigureret endnu. Indsæt din firebaseConfig først.');
  }
  const existing = getApps();
  cachedApp = existing.length > 0 ? existing[0] : initializeApp(cfg, 'chessgenius-pro');
  cachedDb = getFirestore(cachedApp);
  return cachedDb;
}

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

export function buildRoomShareUrl(roomCode: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set('room', roomCode.toUpperCase());
  return url.toString();
}

export async function createOnlineRoom(params: {
  hostName: string;
  colorChoice: PlayerColorChoice;
  timeControl: TimeControlPreset;
  allowCoach: boolean;
}): Promise<OnlineRoomDoc> {
  const db = getDb();
  const { playerId } = getLocalPlayerIdentity();
  saveLocalPlayerName(params.hostName);

  const hostIsWhite =
    params.colorChoice === 'random'
      ? Math.random() < 0.5
      : params.colorChoice === 'w';

  let roomCode = generateRoomCode();
  // Ensure no collision
  const existingSnap = await getDoc(doc(db, ROOMS_COLLECTION, roomCode));
  if (existingSnap.exists()) {
    roomCode = generateRoomCode();
  }

  const now = Date.now();
  const initialTimeMs = params.timeControl.initialSeconds * 1000;

  const roomDoc: OnlineRoomDoc = {
    roomCode,
    status: 'waiting',
    createdAt: now,
    updatedAt: now,
    hostId: playerId,
    hostName: params.hostName.trim() || 'Vært',
    guestId: null,
    guestName: null,
    whitePlayerId: hostIsWhite ? playerId : '',
    blackPlayerId: hostIsWhite ? null : playerId,
    allowCoach: params.allowCoach,
    timeControlId: params.timeControl.id,
    initialSeconds: params.timeControl.initialSeconds,
    incrementSeconds: params.timeControl.incrementSeconds,
    whiteTimeMs: initialTimeMs,
    blackTimeMs: initialTimeMs,
    lastMoveTimestamp: null,
    initialFen: DEFAULT_FEN,
    fen: DEFAULT_FEN,
    moveHistory: [],
    endReason: 'playing',
    winner: null,
    drawOfferBy: null,
    rematchOfferBy: null,
    hostLastSeen: now,
    guestLastSeen: null,
  };

  await setDoc(doc(db, ROOMS_COLLECTION, roomCode), roomDoc);
  return roomDoc;
}

export async function joinOnlineRoom(
  rawCode: string,
  playerName: string
): Promise<OnlineRoomDoc> {
  const db = getDb();
  const roomCode = rawCode.trim().toUpperCase();
  if (!roomCode) throw new Error('Indtast en gyldig rumkode.');

  const { playerId } = getLocalPlayerIdentity();
  saveLocalPlayerName(playerName);

  const roomRef = doc(db, ROOMS_COLLECTION, roomCode);
  const snap = await getDoc(roomRef);
  if (!snap.exists()) {
    throw new Error(`Rummet "${roomCode}" blev ikke fundet. Tjek koden og prøv igen.`);
  }

  const data = snap.data() as OnlineRoomDoc;
  const now = Date.now();

  // Rejoining as Host
  if (data.hostId === playerId) {
    await updateDoc(roomRef, { hostLastSeen: now });
    return { ...data, hostLastSeen: now };
  }

  // Rejoining as existing Guest
  if (data.guestId === playerId) {
    await updateDoc(roomRef, { guestLastSeen: now });
    return { ...data, guestLastSeen: now };
  }

  // Joining open seat as Guest
  if (!data.guestId) {
    const cleanName = playerName.trim() || 'Gæst';
    const updates: Partial<OnlineRoomDoc> = {
      guestId: playerId,
      guestName: cleanName,
      status: 'playing',
      updatedAt: now,
      guestLastSeen: now,
      whitePlayerId: data.whitePlayerId || playerId,
      blackPlayerId: data.blackPlayerId || playerId,
    };
    await updateDoc(roomRef, updates);
    return { ...data, ...updates } as OnlineRoomDoc;
  }

  throw new Error('Dette rum har allerede 2 spillere.');
}

export function subscribeOnlineRoom(
  roomCode: string,
  onUpdate: (room: OnlineRoomDoc) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = getDb();
  const roomRef = doc(db, ROOMS_COLLECTION, roomCode.toUpperCase());
  return onSnapshot(
    roomRef,
    (snap) => {
      if (snap.exists()) {
        onUpdate(snap.data() as OnlineRoomDoc);
      }
    },
    (err) => {
      console.error('Firestore rum-fejl:', err);
      onError?.(err);
    }
  );
}

export async function pushOnlineMove(params: {
  room: OnlineRoomDoc;
  nextFen: string;
  newMove: MoveRecord;
  whiteTimeMs: number;
  blackTimeMs: number;
  endReason: GameEndStatus;
  winner: Color | null;
}): Promise<void> {
  const db = getDb();
  const { room, nextFen, newMove, whiteTimeMs, blackTimeMs, endReason, winner } = params;
  const now = Date.now();
  const updatedHistory = [...room.moveHistory, newMove];

  await updateDoc(doc(db, ROOMS_COLLECTION, room.roomCode), {
    fen: nextFen,
    moveHistory: updatedHistory,
    whiteTimeMs,
    blackTimeMs,
    lastMoveTimestamp: now,
    updatedAt: now,
    status: endReason === 'playing' ? 'playing' : 'finished',
    endReason,
    winner,
    drawOfferBy: null, // Any move declines/clears pending draw offer
  });
}

export async function sendRoomHeartbeat(
  roomCode: string,
  isHost: boolean
): Promise<void> {
  try {
    const db = getDb();
    await updateDoc(
      doc(db, ROOMS_COLLECTION, roomCode),
      isHost ? { hostLastSeen: Date.now() } : { guestLastSeen: Date.now() }
    );
  } catch {
    // Ignore transient network blip
  }
}

export async function offerOnlineDraw(roomCode: string, byColor: Color): Promise<void> {
  const db = getDb();
  await updateDoc(doc(db, ROOMS_COLLECTION, roomCode), {
    drawOfferBy: byColor,
    updatedAt: Date.now(),
  });
}

export async function respondOnlineDraw(
  roomCode: string,
  accept: boolean
): Promise<void> {
  const db = getDb();
  if (accept) {
    await updateDoc(doc(db, ROOMS_COLLECTION, roomCode), {
      status: 'finished',
      endReason: 'draw_agreed',
      winner: null,
      drawOfferBy: null,
      updatedAt: Date.now(),
    });
  } else {
    await updateDoc(doc(db, ROOMS_COLLECTION, roomCode), {
      drawOfferBy: null,
      updatedAt: Date.now(),
    });
  }
}

export async function resignOnlineRoom(
  roomCode: string,
  resigningColor: Color
): Promise<void> {
  const db = getDb();
  const winner: Color = resigningColor === 'w' ? 'b' : 'w';
  await updateDoc(doc(db, ROOMS_COLLECTION, roomCode), {
    status: 'finished',
    endReason: 'resigned',
    winner,
    drawOfferBy: null,
    updatedAt: Date.now(),
  });
}

export async function claimOnlineTimeoutVictory(
  roomCode: string,
  winner: Color,
  whiteTimeMs: number,
  blackTimeMs: number
): Promise<void> {
  const db = getDb();
  const c = new Chess();
  void c;
  await updateDoc(doc(db, ROOMS_COLLECTION, roomCode), {
    status: 'finished',
    endReason: 'timeout',
    winner,
    whiteTimeMs,
    blackTimeMs,
    updatedAt: Date.now(),
  });
}

export async function requestOrStartOnlineRematch(
  room: OnlineRoomDoc,
  myColor: Color
): Promise<void> {
  const db = getDb();
  const roomRef = doc(db, ROOMS_COLLECTION, room.roomCode);

  if (room.rematchOfferBy && room.rematchOfferBy !== myColor) {
    // Both players agreed! Swap colors and start fresh game in same room!
    const now = Date.now();
    const freshTimeMs = room.initialSeconds * 1000;
    await updateDoc(roomRef, {
      status: 'playing',
      whitePlayerId: room.blackPlayerId || room.hostId,
      blackPlayerId: room.whitePlayerId,
      initialFen: DEFAULT_FEN,
      fen: DEFAULT_FEN,
      moveHistory: [],
      whiteTimeMs: freshTimeMs,
      blackTimeMs: freshTimeMs,
      lastMoveTimestamp: null,
      endReason: 'playing',
      winner: null,
      drawOfferBy: null,
      rematchOfferBy: null,
      updatedAt: now,
    });
  } else {
    await updateDoc(roomRef, {
      rematchOfferBy: myColor,
      updatedAt: Date.now(),
    });
  }
}
