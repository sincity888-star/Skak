/**
 * Converts English SAN (N, B, R, Q, K) to authentic Danish SAN (S, L, T, D, K).
 * Example: Nf3 -> Sf3, Bb5+ -> Lb5+, Qxd4 -> Dxd4, Rae1 -> Tae1, e8=Q# -> e8=D#
 */
export function toDanishSan(san: string): string {
  if (!san) return '';
  return san.replace(/[NBRQK]/g, (match) => {
    switch (match) {
      case 'N':
        return 'S'; // Springer
      case 'B':
        return 'L'; // Løber
      case 'R':
        return 'T'; // Tårn
      case 'Q':
        return 'D'; // Dronning
      case 'K':
        return 'K'; // Konge
      default:
        return match;
    }
  });
}

export function formatEvalLabel(
  evalCpWhite: number | null,
  mateWhite: number | null
): string {
  if (mateWhite !== null) {
    if (mateWhite === 0) return 'MAT';
    return `${mateWhite > 0 ? '+' : '-'}M${Math.abs(mateWhite)}`;
  }
  if (evalCpWhite === null) return '0.0';
  const pawns = evalCpWhite / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`;
}
