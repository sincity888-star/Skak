# ChessGenius Pro — Dansk Skakcomputer, Taktik & Online Skak

Moderne, responsivt 2D-skakspil bygget til desktop, tablet og mobil med **Vite + React + TypeScript + Tailwind CSS + Framer Motion**, `chess.js`, **Stockfish 19 WASM** (Web Worker) og **Firebase Cloud Firestore** multiplayer.

## Funktioner
- **Skakcomputer (600–2200 ELO):** Trinløs sværhedsgrad, 4 spillestile (*Balanceret*, *Aggressiv*, *Positionel*, *Menneskelig*) og valgfrie åbningsbøger.
- **Læringsfunktioner:** Live danske åbningsnavne (ECO) på displayet, Stockfish-trænerforslag med pil på brættet og advarsel ved fejltræk med mulighed for at fortryde.
- **Skakur / Betænkningstid:** Bullet, Blitz, Hurtig og Klassisk med Fischer-inkrement samt lydadvarsel ved lav tid.
- **Taktik-Akademi:** 20 danske træningsopgaver (*Mat i 1*, *Mat i 2*, *Taktiske motiver*, *Slutspil*) med Taktik-ELO, streak og 2-trins hint.
- **PGN & FEN Værktøj:** Eksportér/download `.pgn`, importér PGN/FEN til trinvis gennemspilning og spil videre mod AI fra enhver stilling.
- **12 Hukommelsespladser:** Gem og indlæs op til 12 partier lokalt.
- **Firebase Online Multiplayer:** Opret rum med 6-tegns kode eller delbart invitationslink (`?room=KODE`), Fair Play / Læringsrum, remis, opgiv og revanche med farveskift.

## Udvikling

```bash
npm install
npm run dev
```
