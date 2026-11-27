import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, Download, FileText, Play, Sparkles, Upload, X } from 'lucide-react';

interface PgnModalProps {
  pgnText: string;
  currentFen: string;
  onDownloadPgn: () => void;
  onImportPgnOrFen: (rawText: string, startReplayAtStart: boolean) => void;
  onClose: () => void;
}

const SAMPLE_OPERA_PGN = `[Event "Opera-partiet i Paris"]
[Site "Paris"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Hertugen af Braunschweig & Grev Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;

export const PgnModal: React.FC<PgnModalProps> = ({
  pgnText,
  currentFen,
  onDownloadPgn,
  onImportPgnOrFen,
  onClose,
}) => {
  const [tab, setTab] = useState<'export' | 'import'>('export');
  const [importInput, setImportInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedPgn, setCopiedPgn] = useState(false);
  const [copiedFen, setCopiedFen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCopy = (text: string, type: 'pgn' | 'fen') => {
    navigator.clipboard.writeText(text).then(() => {
      if (type === 'pgn') {
        setCopiedPgn(true);
        setTimeout(() => setCopiedPgn(false), 1800);
      } else {
        setCopiedFen(true);
        setTimeout(() => setCopiedFen(false), 1800);
      }
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportInput(reader.result);
        setErrorMsg(null);
      }
    };
    reader.readAsText(file);
  };

  const runImport = (startAtBeginning: boolean) => {
    try {
      setErrorMsg(null);
      onImportPgnOrFen(importInput, startAtBeginning);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Kunne ikke læse PGN/FEN. Tjek formatet og prøv igen.'
      );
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
        className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-xl max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-100">
                PGN & FEN Værktøj
              </h2>
              <p className="text-xs text-slate-400">
                Eksportér partier eller indlæs PGN til trinvis gennemspilning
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

        {/* Tabs */}
        <div className="grid grid-cols-2 p-2 bg-slate-950/60 border-b border-slate-800 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('export')}
            className={`py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              tab === 'export'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200 bg-slate-900'
            }`}
          >
            Eksportér aktuelt parti
          </button>
          <button
            type="button"
            onClick={() => setTab('import')}
            className={`py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              tab === 'import'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200 bg-slate-900'
            }`}
          >
            Importér PGN / FEN
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-4">
          {tab === 'export' ? (
            <>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-slate-300">
                    PGN-notation (inkl. headers & åbning)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(pgnText, 'pgn')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700 cursor-pointer"
                    >
                      {copiedPgn ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          Kopieret!
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Kopiér PGN
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onDownloadPgn}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs text-slate-950 font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download .pgn
                    </button>
                  </div>
                </div>
                <textarea
                  readOnly
                  value={pgnText}
                  rows={8}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 font-mono-lcd text-xs text-slate-200 focus:outline-none custom-scrollbar"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-slate-300">
                    Aktuel FEN-stilling
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(currentFen, 'fen')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700 cursor-pointer"
                  >
                    {copiedFen ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        FEN kopieret!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Kopiér FEN
                      </>
                    )}
                  </button>
                </div>
                <input
                  readOnly
                  value={currentFen}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 font-mono-lcd text-xs text-emerald-300 focus:outline-none"
                />
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  Indsæt PGN-parti eller FEN-streng:
                </span>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pgn,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    Vælg .pgn-fil
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImportInput(SAMPLE_OPERA_PGN);
                      setErrorMsg(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-xs text-sky-300 border border-sky-500/30 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Morphys Opera-parti
                  </button>
                </div>
              </div>

              <textarea
                value={importInput}
                onChange={(e) => setImportInput(e.target.value)}
                placeholder="Indsæt PGN (fx 1. e4 e5 2. Nf3 Nc6 ...) eller en FEN-stilling her..."
                rows={7}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 font-mono-lcd text-xs text-slate-100 focus:outline-none focus:border-amber-400 custom-scrollbar"
              />

              {errorMsg && (
                <div className="p-2.5 rounded-lg bg-red-950/70 border border-red-500/50 text-xs text-red-200">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => runImport(true)}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm shadow cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  Trinvis gennemspilning (fra træk 1)
                </button>
                <button
                  type="button"
                  onClick={() => runImport(false)}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-semibold text-xs sm:text-sm cursor-pointer"
                >
                  Gå til slutstilling
                </button>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
};
