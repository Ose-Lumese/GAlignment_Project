/**
 * algorithm.js
 * Needleman–Wunsch Global Sequence Alignment Algorithm
 * Implements dynamic programming matrix construction and traceback.
 */

const TRACE = { DIAG: 'D', UP: 'U', LEFT: 'L', NONE: 'N' };

/**
 * Performs global sequence alignment using the Needleman–Wunsch algorithm.
 * @param {string} seq1 - First sequence (rows)
 * @param {string} seq2 - Second sequence (columns)
 * @param {number} matchScore - Score for a match
 * @param {number} mismatchPenalty - Penalty for a mismatch (negative)
 * @param {number} gapPenalty - Penalty for a gap (negative)
 * @returns {Object} Result containing score, alignments, matrix, and traceback path
 */
function needlemanWunsch(seq1, seq2, matchScore = 1, mismatchPenalty = -1, gapPenalty = -1) {
  const m = seq1.length;
  const n = seq2.length;

  // ── 1. Allocate scoring matrix and traceback matrix ──────────────────────
  const score = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  const trace = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(TRACE.NONE));

  // ── 2. Initialize first row and column with gap penalties ─────────────────
  for (let i = 0; i <= m; i++) {
    score[i][0] = i * gapPenalty;
    trace[i][0] = i === 0 ? TRACE.NONE : TRACE.UP;
  }
  for (let j = 0; j <= n; j++) {
    score[0][j] = j * gapPenalty;
    trace[0][j] = j === 0 ? TRACE.NONE : TRACE.LEFT;
  }

  // ── 3. Fill the scoring matrix ────────────────────────────────────────────
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const isMatch = seq1[i - 1] === seq2[j - 1];
      const diagScore = score[i - 1][j - 1] + (isMatch ? matchScore : mismatchPenalty);
      const upScore   = score[i - 1][j]     + gapPenalty;
      const leftScore = score[i][j - 1]     + gapPenalty;

      const best = Math.max(diagScore, upScore, leftScore);
      score[i][j] = best;

      // Record traceback direction (prefer diagonal > up > left on ties)
      if (best === diagScore)     trace[i][j] = TRACE.DIAG;
      else if (best === upScore)  trace[i][j] = TRACE.UP;
      else                        trace[i][j] = TRACE.LEFT;
    }
  }

  // ── 4. Traceback from bottom-right to top-left ────────────────────────────
  const path = []; // array of [i, j] visited
  let aligned1 = '';
  let aligned2 = '';
  let i = m, j = n;

  while (i > 0 || j > 0) {
    path.push([i, j]);
    const dir = trace[i][j];

    if (dir === TRACE.DIAG) {
      aligned1 = seq1[i - 1] + aligned1;
      aligned2 = seq2[j - 1] + aligned2;
      i--; j--;
    } else if (dir === TRACE.UP) {
      aligned1 = seq1[i - 1] + aligned1;
      aligned2 = '-' + aligned2;
      i--;
    } else { // LEFT
      aligned1 = '-' + aligned1;
      aligned2 = seq2[j - 1] + aligned2;
      j--;
    }
  }
  path.push([0, 0]); // include origin

  // ── 5. Compute alignment statistics ──────────────────────────────────────
  let matches = 0, mismatches = 0, gaps = 0;
  const symbols = [];

  for (let k = 0; k < aligned1.length; k++) {
    const a = aligned1[k], b = aligned2[k];
    if (a === '-' || b === '-') {
      gaps++;
      symbols.push(' ');
    } else if (a === b) {
      matches++;
      symbols.push('|');
    } else {
      mismatches++;
      symbols.push('·');
    }
  }

  const alignLen = aligned1.length;
  const similarity = alignLen > 0 ? ((matches / alignLen) * 100).toFixed(1) : 0;

  return {
    score:       score[m][n],
    aligned1,
    aligned2,
    symbols,
    matches,
    mismatches,
    gaps,
    similarity,
    matrix:      score,
    traceMatrix: trace,
    tracebackPath: path,
    seq1,
    seq2,
  };
}

/**
 * Validates a sequence string.
 * Accepts DNA (ATGCN), RNA (AUGCN), or protein (standard 20 AA + X/*)
 * @param {string} seq
 * @returns {{ valid: boolean, type: string|null, error: string|null }}
 */
function validateSequence(seq) {
  if (!seq || seq.trim().length === 0) {
    return { valid: false, type: null, error: 'Sequence cannot be empty.' };
  }

  const dnaPattern     = /^[ATGCN]+$/i;
  const rnaPattern     = /^[AUGCN]+$/i;
  const proteinPattern = /^[ACDEFGHIKLMNPQRSTVWYX*]+$/i;

  if (dnaPattern.test(seq))     return { valid: true, type: 'DNA',     error: null };
  if (rnaPattern.test(seq))     return { valid: true, type: 'RNA',     error: null };
  if (proteinPattern.test(seq)) return { valid: true, type: 'Protein', error: null };

  // Find the offending character
  const bad = [...seq].find(c => !/[ACDEFGHIKLMNPQRSTVWYX*AUGCN]/i.test(c));
  return {
    valid: false,
    type: null,
    error: `Invalid character '${bad}' found. Use DNA (ATGCN), RNA (AUGCN), or protein (amino acid) characters.`,
  };
}