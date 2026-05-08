/**
 * ui.js
 * DOM interaction and rendering logic for GlobalAlignment.
 * Depends on algorithm.js being loaded first.
 */

/* ── Sample sequences ────────────────────────────────────── */
const SAMPLES = [
  { label: 'DNA Basic',    s1: 'ATGCT',      s2: 'ATGGT' },
  { label: 'DNA Medium',   s1: 'GCATGCU',    s2: 'GATTACA' },
  { label: 'DNA Long',     s1: 'AGCTAGCTAGCT', s2: 'AGCGATCGAGCT' },
  { label: 'Protein',      s1: 'HEAGAWGHEE', s2: 'PAWHEAE' },
  { label: 'Similar',      s1: 'AAAAACCCCCGGGG', s2: 'AAAACCCCCGGGGT' },
  { label: 'Different',    s1: 'ATCGATCG',   s2: 'GCTAGCTA' },
];

/* ── DOM references ──────────────────────────────────────── */
const $ = id => document.getElementById(id);

const ui = {
  seq1:         $('seq1'),
  seq2:         $('seq2'),
  err1:         $('err1'),
  err2:         $('err2'),
  cnt1:         $('cnt1'),
  cnt2:         $('cnt2'),
  matchScore:   $('matchScore'),
  mismatchPen:  $('mismatchPen'),
  gapPen:       $('gapPen'),
  runBtn:       $('runBtn'),
  clearBtn:     $('clearBtn'),
  exportBtn:    $('exportBtn'),
  spinner:      $('spinner'),
  resultsSection: $('results-section'),
  // score cards
  cardScore:    $('cardScore'),
  cardSim:      $('cardSim'),
  cardMatch:    $('cardMatch'),
  cardMismatch: $('cardMismatch'),
  cardGap:      $('cardGap'),
  cardLen:      $('cardLen'),
  // alignment
  alignDisplay: $('alignDisplay'),
  simBarFill:   $('simBarFill'),
  simBarLabel:  $('simBarLabel'),
  // matrix
  matrixContainer: $('matrixContainer'),
  // tabs
  tabBtns:      document.querySelectorAll('.tab-btn'),
  tabPanes:     document.querySelectorAll('.tab-pane'),
  // samples
  samplesRow:   $('samplesRow'),
};

let lastResult = null; // stores last alignment result for export

/* ── Initialization ──────────────────────────────────────── */
function init() {
  buildSampleTags();
  bindEvents();
  updateCounters();
}

/* ── Sample Tags ─────────────────────────────────────────── */
function buildSampleTags() {
  SAMPLES.forEach(s => {
    const btn = document.createElement('button');
    btn.className = 'sample-tag';
    btn.textContent = s.label;
    btn.title = `S1: ${s.s1} | S2: ${s.s2}`;
    btn.addEventListener('click', () => {
      ui.seq1.value = s.s1;
      ui.seq2.value = s.s2;
      clearErrors();
      updateCounters();
    });
    ui.samplesRow.appendChild(btn);
  });
}

/* ── Event Bindings ──────────────────────────────────────── */
function bindEvents() {
  ui.seq1.addEventListener('input', () => { sanitize(ui.seq1); updateCounters(); clearError(ui.err1, ui.seq1); });
  ui.seq2.addEventListener('input', () => { sanitize(ui.seq2); updateCounters(); clearError(ui.err2, ui.seq2); });

  ui.runBtn.addEventListener('click', runAlignment);
  ui.clearBtn.addEventListener('click', clearAll);
  ui.exportBtn.addEventListener('click', exportResult);

  ui.tabBtns.forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Allow Ctrl+Enter to run
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') runAlignment();
  });
}

/* ── Sanitize input (remove whitespace, uppercase) ─────── */
function sanitize(textarea) {
  const pos = textarea.selectionStart;
  const cleaned = textarea.value.replace(/\s+/g, '').toUpperCase();
  textarea.value = cleaned;
  try { textarea.setSelectionRange(pos, pos); } catch(e) {}
}

/* ── Character counters ──────────────────────────────────── */
function updateCounters() {
  ui.cnt1.textContent = `${ui.seq1.value.length} chars`;
  ui.cnt2.textContent = `${ui.seq2.value.length} chars`;
}

/* ── Validation helpers ──────────────────────────────────── */
function showError(errEl, textareaEl, msg) {
  errEl.textContent = msg;
  errEl.classList.add('visible');
  textareaEl.classList.add('error');
}

function clearError(errEl, textareaEl) {
  errEl.textContent = '';
  errEl.classList.remove('visible');
  textareaEl.classList.remove('error');
}

function clearErrors() {
  clearError(ui.err1, ui.seq1);
  clearError(ui.err2, ui.seq2);
}

/* ── Main alignment runner ──────────────────────────────── */
function runAlignment() {
  clearErrors();

  const s1 = ui.seq1.value.trim();
  const s2 = ui.seq2.value.trim();

  // Validate
  const v1 = validateSequence(s1);
  const v2 = validateSequence(s2);
  let hasErr = false;

  if (!v1.valid) { showError(ui.err1, ui.seq1, v1.error); hasErr = true; }
  if (!v2.valid) { showError(ui.err2, ui.seq2, v2.error); hasErr = true; }
  if (hasErr) return;

  // Read scoring params
  const matchScore      = parseFloat(ui.matchScore.value)  || 1;
  const mismatchPenalty = parseFloat(ui.mismatchPen.value)  || -1;
  const gapPenalty      = parseFloat(ui.gapPen.value)       || -1;

  // Show spinner
  ui.runBtn.disabled = true;
  ui.spinner.classList.add('active');

  // Run in next tick to allow UI to update
  setTimeout(() => {
    lastResult = needlemanWunsch(s1, s2, matchScore, mismatchPenalty, gapPenalty);

    renderResults(lastResult);
    renderMatrix(lastResult);

    ui.spinner.classList.remove('active');
    ui.runBtn.disabled = false;
    ui.exportBtn.disabled = false;

    // Reveal results
    ui.resultsSection.classList.add('visible');
    ui.resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 30);
}

/* ── Render alignment results ────────────────────────────── */
function renderResults(res) {
  // Score cards
  ui.cardScore.textContent    = res.score;
  ui.cardSim.textContent      = `${res.similarity}%`;
  ui.cardMatch.textContent    = res.matches;
  ui.cardMismatch.textContent = res.mismatches;
  ui.cardGap.textContent      = res.gaps;
  ui.cardLen.textContent      = res.aligned1.length;

  // Similarity bar
  ui.simBarFill.style.width = `${res.similarity}%`;
  ui.simBarLabel.textContent = `${res.similarity}% identity`;

  // Alignment display
  renderAlignmentRows(res);
}

/* ── Build aligned sequence visualization ─────────────────── */
function renderAlignmentRows(res) {
  const { aligned1, aligned2, symbols } = res;

  // Build rows
  const row1    = buildCharRow(aligned1, symbols, '1');
  const symRow  = buildSymbolRow(symbols);
  const row2    = buildCharRow(aligned2, symbols, '2');

  ui.alignDisplay.innerHTML = '';
  ui.alignDisplay.appendChild(row1);
  ui.alignDisplay.appendChild(symRow);
  ui.alignDisplay.appendChild(row2);
}

function buildCharRow(seq, symbols, label) {
  const row = document.createElement('div');
  row.className = 'alignment-row';

  const lbl = document.createElement('span');
  lbl.className = 'alignment-seq-label';
  lbl.textContent = `S${label}`;
  row.appendChild(lbl);

  const chars = document.createElement('div');
  chars.className = 'alignment-chars';

  for (let k = 0; k < seq.length; k++) {
    const span = document.createElement('span');
    const sym = symbols[k];
    if (seq[k] === '-') {
      span.className = 'achar gap';
    } else if (sym === '|') {
      span.className = 'achar match';
    } else {
      span.className = 'achar mismatch';
    }
    span.textContent = seq[k];
    chars.appendChild(span);
  }

  row.appendChild(chars);
  return row;
}

function buildSymbolRow(symbols) {
  const row = document.createElement('div');
  row.className = 'alignment-row alignment-symbol-row';

  const lbl = document.createElement('span');
  lbl.className = 'alignment-seq-label';
  lbl.textContent = '';
  row.appendChild(lbl);

  const chars = document.createElement('div');
  chars.className = 'alignment-chars';

  symbols.forEach(sym => {
    const span = document.createElement('span');
    span.className = sym === '|' ? 'sym-char match' : sym === '·' ? 'sym-char mismatch' : 'sym-char gap';
    span.textContent = sym;
    chars.appendChild(span);
  });

  row.appendChild(chars);
  return row;
}

/* ── Render scoring matrix ───────────────────────────────── */
function renderMatrix(res) {
  const { matrix, seq1, seq2, tracebackPath } = res;
  const m = seq1.length, n = seq2.length;

  // Build traceback set for O(1) lookup
  const pathSet = new Set(tracebackPath.map(([i, j]) => `${i},${j}`));

  const table = document.createElement('table');
  table.className = 'matrix-table';

  // ── Header row ─────────────────────────────────────────
  const thead = table.createTHead();
  const hrow = thead.insertRow();
  addTh(hrow, '');   // row-label column
  addTh(hrow, '');   // gap column header
  for (const ch of seq2) addTh(hrow, ch);

  // ── Body ───────────────────────────────────────────────
  const tbody = table.createTBody();

  for (let i = 0; i <= m; i++) {
    const tr = tbody.insertRow();

    // Row header
    const rowLabel = i === 0 ? '' : seq1[i - 1];
    const th = document.createElement('th');
    th.textContent = rowLabel;
    tr.appendChild(th);

    for (let j = 0; j <= n; j++) {
      const td = tr.insertCell();
      const val = matrix[i][j];
      td.textContent = val;

      if (pathSet.has(`${i},${j}`)) {
        td.classList.add('traceback-cell');
      } else if (val > 0) {
        td.classList.add('positive');
      } else if (val < 0) {
        td.classList.add('negative');
      }
    }
  }

  ui.matrixContainer.innerHTML = '';
  ui.matrixContainer.appendChild(table);
}

function addTh(row, text) {
  const th = document.createElement('th');
  th.textContent = text;
  row.appendChild(th);
}

/* ── Tab switching ───────────────────────────────────────── */
function switchTab(tabId) {
  ui.tabBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
  ui.tabPanes.forEach(p => p.classList.toggle('active', p.id === `tab-${tabId}`));
}

/* ── Clear all ───────────────────────────────────────────── */
function clearAll() {
  ui.seq1.value = '';
  ui.seq2.value = '';
  clearErrors();
  updateCounters();
  ui.resultsSection.classList.remove('visible');
  ui.exportBtn.disabled = true;
  lastResult = null;
}

/* ── Export as text file ─────────────────────────────────── */
function exportResult() {
  if (!lastResult) return;
  const r = lastResult;

  const lines = [
    '========================================',
    '    GlobalAlignment — NW Alignment',
    '========================================',
    '',
    `Sequence 1 : ${r.seq1}`,
    `Sequence 2 : ${r.seq2}`,
    '',
    '--- Aligned Sequences ---',
    `S1: ${r.aligned1}`,
    `    ${r.symbols.join('')}`,
    `S2: ${r.aligned2}`,
    '',
    '--- Statistics ---',
    `Alignment Score : ${r.score}`,
    `Similarity      : ${r.similarity}%`,
    `Alignment Length: ${r.aligned1.length}`,
    `Matches         : ${r.matches}`,
    `Mismatches      : ${r.mismatches}`,
    `Gaps            : ${r.gaps}`,
    '',
    '========================================',
    'Exported by GlobalAlignment',
    `Date: ${new Date().toISOString()}`,
    '========================================',
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = 'alignment_result.txt';
  a.click();
  URL.revokeObjectURL(url);
}

/* ── Bootstrap ───────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', init);