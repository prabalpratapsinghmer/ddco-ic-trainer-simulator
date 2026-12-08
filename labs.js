/**
 * DDCO Digital IC Trainer Kit Simulator — Module 3: 12-Lab Manual, Slot-Agnostic Verifier, Free Practice & 22-IC Inspector
 * Pure Vanilla JavaScript (Zero external dependencies, file:// compatible)
 *
 * Depends on: window.IC_DATABASE (22 ICs), window.CircuitEngine (engine.js), window.TrainerUI (ui.js)
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'ddco_trainer_quicksave_v1';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const COLORS = {
    VCC: '#e53935', GND: '#212121', BLUE: '#1e88e5', YELLOW: '#fdd835',
    GREEN: '#43a047', ORANGE: '#fb8c00', PURPLE: '#8e24aa', WHITE: '#eceff1'
  };

  /* =========================================================================
   * 1. SCOPED STYLES INJECTION
   * ========================================================================= */

  function injectScopedStyles() {
    if (document.getElementById('labs-scoped-styles')) return;
    const style = document.createElement('style');
    style.id = 'labs-scoped-styles';
    style.textContent = [
      '.labs-shell { display: flex; flex-direction: column; height: 100%; font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, sans-serif; color: #e2e8f0; background: #141820; }',
      '.labs-tabs { display: grid; grid-template-columns: 1fr 1fr; background: #0f131a; border-bottom: 1px solid #2d3748; }',
      '.labs-tab-btn { padding: 9px 8px; font-size: 11.5px; font-weight: 800; letter-spacing: 0.03em; color: #94a3b8; background: transparent; border: none; border-bottom: 2px solid transparent; cursor: pointer; }',
      '.labs-tab-btn:hover { color: #e2e8f0; background: #161c26; }',
      '.labs-tab-btn.active { color: #38bdf8; border-bottom-color: #38bdf8; background: #18202c; }',
      '.labs-header { padding: 10px 14px; background: #1a202c; border-bottom: 1px solid #2d3748; }',
      '.labs-kicker { font-size: 10px; font-weight: 800; letter-spacing: 0.09em; text-transform: uppercase; color: #38bdf8; margin-bottom: 4px; }',
      '.labs-select { width: 100%; padding: 7px 9px; font-size: 12px; font-weight: 600; color: #f8fafc; background: #0f131a; border: 1px solid #3b4658; border-radius: 6px; outline: none; cursor: pointer; }',
      '.labs-select:focus { border-color: #38bdf8; }',
      '.labs-scroll { flex: 1 1 auto; overflow-y: auto; padding: 11px 13px; display: flex; flex-direction: column; gap: 11px; }',
      '.labs-card { background: #1a202b; border: 1px solid #2a3342; border-radius: 8px; padding: 10px 11px; }',
      '.labs-card-title { font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.07em; color: #94a3b8; margin: 0 0 7px; display: flex; align-items: center; justify-content: space-between; }',
      '.labs-exp-title { margin: 0 0 4px; font-size: 13.5px; font-weight: 800; color: #f8fafc; line-height: 1.25; }',
      '.labs-exp-subtitle { margin: 0; font-size: 11.2px; color: #94a3b8; line-height: 1.4; }',
      '.labs-ic-pills { display: flex; flex-wrap: wrap; gap: 6px; }',
      '.labs-ic-pill { display: inline-flex; align-items: center; gap: 5px; padding: 4px 8px; font-size: 11px; font-weight: 700; color: #bae6fd; background: #14283d; border: 1px solid #2563eb; border-radius: 14px; cursor: pointer; }',
      '.labs-ic-pill:hover { background: #1d4ed8; color: #ffffff; }',
      '.labs-ic-pill-slot { font-family: monospace; font-size: 10px; color: #7dd3fc; }',
      '.labs-equations { font-family: "SFMono-Regular", Consolas, monospace; font-size: 10.8px; color: #cbd5e1; background: #0f141c; border: 1px solid #253041; border-radius: 6px; padding: 7px 9px; line-height: 1.5; white-space: pre-wrap; }',
      '.labs-warning-note { margin-top: 7px; padding: 6px 8px; font-size: 10.8px; line-height: 1.38; color: #fde68a; background: rgba(180, 83, 9, 0.22); border: 1px solid rgba(245, 158, 11, 0.45); border-radius: 6px; }',
      '.labs-actions-row { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }',
      '.labs-btn { display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 7px 9px; font-size: 11.5px; font-weight: 700; border-radius: 6px; border: 1px solid #334155; background: #232b38; color: #f1f5f9; cursor: pointer; }',
      '.labs-btn:hover { background: #2d3849; border-color: #475569; }',
      '.labs-btn-primary { background: #0284c7; border-color: #38bdf8; color: #ffffff; }',
      '.labs-btn-primary:hover { background: #0369a1; }',
      '.labs-btn-success { background: #15803d; border-color: #22c55e; color: #ffffff; }',
      '.labs-btn-success:hover { background: #166534; }',
      '.labs-btn-amber { background: #b45309; border-color: #f59e0b; color: #ffffff; }',
      '.labs-btn-amber:hover { background: #92400e; }',
      '.labs-btn-purple { background: #6b21a8; border-color: #a855f7; color: #ffffff; }',
      '.labs-btn-purple:hover { background: #581c87; }',
      '.labs-btn-sm { padding: 4px 7px; font-size: 10.5px; border-radius: 4px; }',
      '.labs-btn-full { width: 100%; }',
      '.labs-checklist { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 5px; }',
      '.labs-step-item { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; padding: 5px 6px; border-radius: 5px; background: #131820; border: 1px solid #242d3b; font-size: 11px; line-height: 1.35; }',
      '.labs-step-item.checked { opacity: 0.62; }',
      '.labs-step-item.checked .labs-step-text { text-decoration: line-through; }',
      '.labs-step-label { display: flex; align-items: flex-start; gap: 6px; cursor: pointer; flex: 1; }',
      '.labs-step-label input { margin-top: 2px; accent-color: #22c55e; cursor: pointer; }',
      '.labs-locate-btn { flex-shrink: 0; padding: 2px 6px; font-size: 10px; font-weight: 700; color: #7dd3fc; background: #0f2438; border: 1px solid #1e4b75; border-radius: 4px; cursor: pointer; white-space: nowrap; }',
      '.labs-locate-btn:hover { background: #0284c7; color: #ffffff; border-color: #38bdf8; }',
      '.labs-table-wrap { overflow-x: auto; border: 1px solid #283242; border-radius: 6px; }',
      '.labs-table { width: 100%; border-collapse: collapse; font-family: "SFMono-Regular", Consolas, monospace; font-size: 10.5px; text-align: center; }',
      '.labs-table th { background: #0f141c; color: #94a3b8; font-weight: 700; padding: 5px 4px; border-bottom: 1px solid #2b3545; white-space: nowrap; }',
      '.labs-table td { padding: 4px; border-bottom: 1px solid #202835; color: #e2e8f0; }',
      '.labs-table tr:last-child td { border-bottom: none; }',
      '.labs-table tr.row-pass { background: rgba(21, 128, 61, 0.16); }',
      '.labs-table tr.row-fail { background: rgba(185, 28, 28, 0.22); }',
      '.labs-badge-pass { display: inline-block; padding: 1px 5px; border-radius: 3px; background: #16a34a; color: #ffffff; font-weight: 800; font-size: 9.5px; }',
      '.labs-badge-fail { display: inline-block; padding: 1px 5px; border-radius: 3px; background: #dc2626; color: #ffffff; font-weight: 800; font-size: 9.5px; }',
      '.labs-verify-summary { display: flex; align-items: center; justify-content: space-between; padding: 7px 9px; border-radius: 6px; font-size: 11.5px; font-weight: 800; margin-bottom: 8px; }',
      '.labs-verify-summary.all-pass { background: rgba(22, 163, 74, 0.22); border: 1px solid #22c55e; color: #86efac; }',
      '.labs-verify-summary.has-fail { background: rgba(220, 38, 38, 0.22); border: 1px solid #ef4444; color: #fca5a5; }',
      '.labs-seq-step { padding: 7px 9px; border-radius: 6px; border: 1px solid #2a3444; background: #12171f; margin-bottom: 6px; font-size: 11px; line-height: 1.4; }',
      '.labs-seq-step.active { border-color: #38bdf8; background: #142235; }',
      '.labs-seq-step.done { border-color: #22c55e; background: rgba(21, 128, 61, 0.16); }',
      '.labs-seq-step-head { display: flex; align-items: center; justify-content: space-between; font-weight: 700; margin-bottom: 3px; }',
      '.labs-form-row { display: grid; grid-template-columns: 1fr 90px; gap: 7px; margin-bottom: 8px; }',
      '.labs-hotswap-strip { display: flex; flex-wrap: wrap; gap: 5px; }',
      '.labs-diag-list { list-style: none; margin: 0; padding: 0; max-height: 185px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; font-family: monospace; font-size: 10.5px; }',
      '.labs-diag-row { display: flex; justify-content: space-between; gap: 6px; padding: 3px 6px; border-radius: 4px; background: #10151e; }',
      '.labs-diag-row.pass { border-left: 3px solid #22c55e; }',
      '.labs-diag-row.fail { border-left: 3px solid #ef4444; color: #fca5a5; }',
      '.labs-footer { padding: 9px 13px; background: #11151c; border-top: 1px solid #2a3342; display: flex; flex-direction: column; gap: 6px; }',
      '.labs-footer-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }',
      '.labs-probe-hud { position: fixed; z-index: 320; pointer-events: none; min-width: 225px; max-width: 310px; padding: 8px 11px; border-radius: 8px; background: rgba(12, 17, 24, 0.96); border: 1.5px solid #38bdf8; box-shadow: 0 12px 28px rgba(0, 0, 0, 0.65); color: #f8fafc; font-family: "Segoe UI", sans-serif; font-size: 11.5px; }',
      '.labs-probe-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; }',
      '.labs-probe-sock { font-family: monospace; font-weight: 800; font-size: 12px; color: #e2e8f0; }',
      '.labs-probe-pill { font-family: monospace; font-size: 10.5px; font-weight: 800; padding: 2px 6px; border-radius: 4px; }',
      '.labs-probe-pill.st-1 { background: #16a34a; color: #ffffff; }',
      '.labs-probe-pill.st-0 { background: #2563eb; color: #ffffff; }',
      '.labs-probe-pill.st-Z { background: #475569; color: #f1f5f9; }',
      '.labs-probe-pill.st-X { background: #dc2626; color: #ffffff; }',
      '.labs-probe-meta { font-size: 11px; color: #94a3b8; line-height: 1.38; }',
      '.labs-probe-ic { color: #7dd3fc; font-weight: 600; }',
      '.labs-modal-svg-wrap { display: flex; justify-content: center; margin: 6px 0 12px; background: #0d1219; border: 1px solid #263142; border-radius: 8px; padding: 10px; }',
      '.labs-modal-truth-wrap { margin-top: 10px; max-height: 170px; overflow-y: auto; border: 1px solid #263142; border-radius: 6px; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  /* =========================================================================
   * 2. DYNAMIC ZIF PIN HELPER (ALL REFERENCE WIRES USE icPinToZifPin!)
   * ========================================================================= */

  function icSock(slot, icId, icPin) {
    const ic = global.IC_DATABASE[String(icId)];
    const zPin = global.CircuitEngine.icPinToZifPin(ic.pinsCount, icPin);
    return 'zif-' + slot + '-p' + zPin;
  }

  function powerWiresForSlot(slot, icId) {
    const ic = global.IC_DATABASE[String(icId)];
    const vccSock = icSock(slot, icId, ic.vccPin);
    const gndSock = icSock(slot, icId, ic.gndPin);
    return [
      { from: 'zif-' + slot + '-vcc', to: vccSock, color: COLORS.VCC, desc: 'Slot ' + slot + ' (' + icId + ') VCC: +5V → ' + vccSock + ' (IC Pin ' + ic.vccPin + ')' },
      { from: 'zif-' + slot + '-gnd', to: gndSock, color: COLORS.GND, desc: 'Slot ' + slot + ' (' + icId + ') GND: GND → ' + gndSock + ' (IC Pin ' + ic.gndPin + ')' }
    ];
  }

  function findSlotByIc(state, icId) {
    for (let s = 1; s <= 4; s++) {
      if (state.slots[s] === icId) return s;
    }
    return null;
  }

  /* =========================================================================
   * 3. ALL 12 DDCO LAB EXPERIMENTS (BUILT WITH CircuitEngine.icPinToZifPin)
   * ========================================================================= */

  function buildExperiments() {
    const p = icSock;
    const pwr = powerWiresForSlot;

    return [
      /* EXP 1: BASIC LOGIC GATES */
      {
        id: 'exp1', title: 'Exp 1: Basic Logic Gates Truth Tables',
        subtitle: 'Verify AND (7408), OR (7432), NOT (7404), and XOR (7486) truth tables simultaneously.',
        type: 'combinational',
        ics: [
          { slot: 1, id: '7408', role: 'Quad AND' }, { slot: 2, id: '7432', role: 'Quad OR' },
          { slot: 3, id: '7404', role: 'Hex NOT' },  { slot: 4, id: '7486', role: 'Quad XOR' }
        ],
        equations: 'AND (7408): Y1 = A · B\nOR  (7432): Y2 = A + B\nNOT (7404): Y3 = A\'\nXOR (7486): Y4 = A ⊕ B',
        warningNote: 'All four ICs are 14-pin DIPs (VCC Pin 14 → ZIF p16, GND Pin 7 → ZIF p7). Verify Circuit is slot-agnostic: place ICs in any bay!',
        wires: pwr(1, '7408').concat(pwr(2, '7432'), pwr(3, '7404'), pwr(4, '7486'), [
          { from: 'in-1', to: p(1, '7408', 1), color: COLORS.BLUE, desc: 'A (in-1) → 7408 1A (Pin 1)' },
          { from: 'in-2', to: p(1, '7408', 2), color: COLORS.GREEN, desc: 'B (in-2) → 7408 1B (Pin 2)' },
          { from: 'in-1', to: p(2, '7432', 1), color: COLORS.BLUE, desc: 'A (in-1) → 7432 1A (Pin 1)' },
          { from: 'in-2', to: p(2, '7432', 2), color: COLORS.GREEN, desc: 'B (in-2) → 7432 1B (Pin 2)' },
          { from: 'in-1', to: p(3, '7404', 1), color: COLORS.BLUE, desc: 'A (in-1) → 7404 1A (Pin 1)' },
          { from: 'in-1', to: p(4, '7486', 1), color: COLORS.BLUE, desc: 'A (in-1) → 7486 1A (Pin 1)' },
          { from: 'in-2', to: p(4, '7486', 2), color: COLORS.GREEN, desc: 'B (in-2) → 7486 1B (Pin 2)' },
          { from: p(1, '7408', 3), to: 'out-1', color: COLORS.YELLOW, desc: '7408 1Y (Pin 3) → out-1 (AND)' },
          { from: p(2, '7432', 3), to: 'out-2', color: COLORS.ORANGE, desc: '7432 1Y (Pin 3) → out-2 (OR)' },
          { from: p(3, '7404', 2), to: 'out-3', color: COLORS.PURPLE, desc: '7404 1Y (Pin 2) → out-3 (NOT A)' },
          { from: p(4, '7486', 3), to: 'out-4', color: COLORS.WHITE, desc: '7486 1Y (Pin 3) → out-4 (XOR)' }
        ]),
        inputCols: [{ sw: 1, label: 'A' }, { sw: 2, label: 'B' }],
        outputCols: [{ out: 1, label: 'AND' }, { out: 2, label: 'OR' }, { out: 3, label: 'NOT' }, { out: 4, label: 'XOR' }],
        testVectors: [
          { inputs: [0, 0], expected: ['0', '0', '1', '0'] }, { inputs: [0, 1], expected: ['0', '1', '1', '1'] },
          { inputs: [1, 0], expected: ['0', '1', '0', '1'] }, { inputs: [1, 1], expected: ['1', '1', '0', '0'] }
        ]
      },

      /* EXP 2: UNIVERSAL GATES — NAND (7400) & NOR (7402) */
      {
        id: 'exp2', title: 'Exp 2: Universal Gates — NAND (7400) & NOR (7402)',
        subtitle: 'Realize NOT, AND, and OR using only 7400 NAND and 7402 NOR universal gates.',
        type: 'combinational',
        ics: [
          { slot: 1, id: '7400', role: 'NAND #1' }, { slot: 3, id: '7400', role: 'NAND #2' },
          { slot: 2, id: '7402', role: 'NOR #1' },  { slot: 4, id: '7402', role: 'NOR #2' }
        ],
        equations: 'NAND (7400): NOT=(A·A)\'→out-1 | AND=((A·B)\')\'→out-2 | OR=(A\'·B\')\'→out-3\nNOR  (7402): NOT=(A+A)\'→out-4 | OR=((A+B)\')\'→out-5  | AND=(A\'+B\')\'→out-6',
        warningNote: 'REVERSED PINOUT (7402): Outputs are IC Pins 1, 4, 10 (ZIF 12), and 13 (ZIF 15)!',
        wires: pwr(1, '7400').concat(pwr(2, '7402'), pwr(3, '7400'), pwr(4, '7402'), [
          { from: 'in-1', to: p(1, '7400', 1), color: COLORS.BLUE, desc: 'NAND NOT: A → 7400 1A (Pin 1)' },
          { from: p(1, '7400', 1), to: p(1, '7400', 2), color: COLORS.BLUE, desc: 'NAND NOT: Tie 1A → 1B' },
          { from: p(1, '7400', 3), to: 'out-1', color: COLORS.YELLOW, desc: 'NAND NOT: 1Y → out-1' },
          { from: 'in-1', to: p(1, '7400', 4), color: COLORS.BLUE, desc: 'NAND AND: A → 7400 2A (Pin 4)' },
          { from: 'in-2', to: p(1, '7400', 5), color: COLORS.GREEN, desc: 'NAND AND: B → 7400 2B (Pin 5)' },
          { from: p(1, '7400', 6), to: p(1, '7400', 9), color: COLORS.ORANGE, desc: 'NAND AND: 2Y (Pin 6) → 3A (Pin 9 / ZIF 11)' },
          { from: p(1, '7400', 9), to: p(1, '7400', 10), color: COLORS.ORANGE, desc: 'NAND AND: Tie 3A → 3B (Pin 10 / ZIF 12)' },
          { from: p(1, '7400', 8), to: 'out-2', color: COLORS.YELLOW, desc: 'NAND AND: 3Y (Pin 8 / ZIF 10) → out-2' },
          { from: 'in-2', to: p(1, '7400', 12), color: COLORS.GREEN, desc: 'NAND OR: B → 4A (Pin 12 / ZIF 14)' },
          { from: p(1, '7400', 12), to: p(1, '7400', 13), color: COLORS.GREEN, desc: 'NAND OR: Tie 4A → 4B (Pin 13 / ZIF 15)' },
          { from: p(1, '7400', 3), to: p(3, '7400', 1), color: COLORS.PURPLE, desc: 'NAND OR: A\' → Slot 3 1A' },
          { from: p(1, '7400', 11), to: p(3, '7400', 2), color: COLORS.PURPLE, desc: 'NAND OR: B\' (Pin 11 / ZIF 13) → Slot 3 1B' },
          { from: p(3, '7400', 3), to: 'out-3', color: COLORS.YELLOW, desc: 'NAND OR: Slot 3 1Y → out-3' },

          { from: 'in-1', to: p(2, '7402', 2), color: COLORS.BLUE, desc: 'NOR NOT (7402): A → 1A (Pin 2)' },
          { from: p(2, '7402', 2), to: p(2, '7402', 3), color: COLORS.BLUE, desc: 'NOR NOT: Tie 1A → 1B (Pin 3)' },
          { from: p(2, '7402', 1), to: 'out-4', color: COLORS.ORANGE, desc: 'NOR NOT: 1Y (Pin 1) → out-4' },
          { from: 'in-1', to: p(2, '7402', 5), color: COLORS.BLUE, desc: 'NOR OR: A → 2A (Pin 5)' },
          { from: 'in-2', to: p(2, '7402', 6), color: COLORS.GREEN, desc: 'NOR OR: B → 2B (Pin 6)' },
          { from: p(2, '7402', 4), to: p(2, '7402', 8), color: COLORS.PURPLE, desc: 'NOR OR: 2Y (Pin 4) → 3A (Pin 8 / ZIF 10)' },
          { from: p(2, '7402', 8), to: p(2, '7402', 9), color: COLORS.PURPLE, desc: 'NOR OR: Tie 3A → 3B (Pin 9 / ZIF 11)' },
          { from: p(2, '7402', 10), to: 'out-5', color: COLORS.ORANGE, desc: 'NOR OR: 3Y (Pin 10 / ZIF 12) → out-5' },
          { from: 'in-2', to: p(2, '7402', 11), color: COLORS.GREEN, desc: 'NOR AND: B → 4A (Pin 11 / ZIF 13)' },
          { from: p(2, '7402', 11), to: p(2, '7402', 12), color: COLORS.GREEN, desc: 'NOR AND: Tie 4A → 4B (Pin 12 / ZIF 14)' },
          { from: p(2, '7402', 1), to: p(4, '7402', 2), color: COLORS.WHITE, desc: 'NOR AND: A\' → Slot 4 1A (Pin 2)' },
          { from: p(2, '7402', 13), to: p(4, '7402', 3), color: COLORS.WHITE, desc: 'NOR AND: B\' (Pin 13 / ZIF 15) → Slot 4 1B (Pin 3)' },
          { from: p(4, '7402', 1), to: 'out-6', color: COLORS.ORANGE, desc: 'NOR AND: Slot 4 1Y (Pin 1) → out-6' }
        ]),
        inputCols: [{ sw: 1, label: 'A' }, { sw: 2, label: 'B' }],
        outputCols: [
          { out: 1, label: 'N-NOT' }, { out: 2, label: 'N-AND' }, { out: 3, label: 'N-OR' },
          { out: 4, label: 'R-NOT' }, { out: 5, label: 'R-OR' },  { out: 6, label: 'R-AND' }
        ],
        testVectors: [
          { inputs: [0, 0], expected: ['1', '0', '0', '1', '0', '0'] },
          { inputs: [0, 1], expected: ['1', '0', '1', '1', '1', '0'] },
          { inputs: [1, 0], expected: ['0', '0', '1', '0', '1', '0'] },
          { inputs: [1, 1], expected: ['0', '1', '1', '0', '1', '1'] }
        ]
      },

      /* EXP 3: HALF ADDER & FULL ADDER */
      {
        id: 'exp3', title: 'Exp 3: Half Adder & Full Adder',
        subtitle: 'Build a Half Adder and cascade it into a Full Adder with 7486, 7408, and 7432.',
        type: 'combinational',
        ics: [{ slot: 1, id: '7486', role: 'XOR (Sum)' }, { slot: 2, id: '7408', role: 'AND (Carry)' }, { slot: 3, id: '7432', role: 'OR (Cout)' }],
        equations: 'HA: Sum = A⊕B (out-1), Carry = A·B (out-2)\nFA: Sum = A⊕B⊕Cin (out-3), Cout = A·B + Cin·(A⊕B) (out-4)',
        warningNote: 'All 3 ICs are 14-pin DIPs (VCC Pin 14 → ZIF p16, GND Pin 7 → ZIF p7).',
        wires: pwr(1, '7486').concat(pwr(2, '7408'), pwr(3, '7432'), [
          { from: 'in-1', to: p(1, '7486', 1), color: COLORS.BLUE, desc: 'A (in-1) → 7486 1A' },
          { from: 'in-2', to: p(1, '7486', 2), color: COLORS.GREEN, desc: 'B (in-2) → 7486 1B' },
          { from: p(1, '7486', 3), to: 'out-1', color: COLORS.YELLOW, desc: '7486 1Y → out-1 (HA Sum)' },
          { from: 'in-1', to: p(2, '7408', 1), color: COLORS.BLUE, desc: 'A (in-1) → 7408 1A' },
          { from: 'in-2', to: p(2, '7408', 2), color: COLORS.GREEN, desc: 'B (in-2) → 7408 1B' },
          { from: p(2, '7408', 3), to: 'out-2', color: COLORS.ORANGE, desc: '7408 1Y → out-2 (HA Carry)' },
          { from: p(1, '7486', 3), to: p(1, '7486', 4), color: COLORS.YELLOW, desc: 'HA Sum → 7486 2A' },
          { from: 'in-3', to: p(1, '7486', 5), color: COLORS.PURPLE, desc: 'Cin (in-3) → 7486 2B' },
          { from: p(1, '7486', 6), to: 'out-3', color: COLORS.YELLOW, desc: '7486 2Y → out-3 (FA Sum)' },
          { from: p(1, '7486', 3), to: p(2, '7408', 4), color: COLORS.YELLOW, desc: 'HA Sum → 7408 2A' },
          { from: 'in-3', to: p(2, '7408', 5), color: COLORS.PURPLE, desc: 'Cin (in-3) → 7408 2B' },
          { from: p(2, '7408', 6), to: p(3, '7432', 1), color: COLORS.ORANGE, desc: '7408 2Y → 7432 1A' },
          { from: p(2, '7408', 3), to: p(3, '7432', 2), color: COLORS.ORANGE, desc: 'HA Carry → 7432 1B' },
          { from: p(3, '7432', 3), to: 'out-4', color: COLORS.WHITE, desc: '7432 1Y → out-4 (FA Cout)' }
        ]),
        inputCols: [{ sw: 1, label: 'A' }, { sw: 2, label: 'B' }, { sw: 3, label: 'Cin' }],
        outputCols: [{ out: 1, label: 'HA_S' }, { out: 2, label: 'HA_C' }, { out: 3, label: 'FA_S' }, { out: 4, label: 'FA_C' }],
        testVectors: [
          { inputs: [0,0,0], expected: ['0','0','0','0'] }, { inputs: [0,0,1], expected: ['0','0','1','0'] },
          { inputs: [0,1,0], expected: ['1','0','1','0'] }, { inputs: [0,1,1], expected: ['1','0','0','1'] },
          { inputs: [1,0,0], expected: ['1','0','1','0'] }, { inputs: [1,0,1], expected: ['1','0','0','1'] },
          { inputs: [1,1,0], expected: ['0','1','0','1'] }, { inputs: [1,1,1], expected: ['0','1','1','1'] }
        ]
      },

      /* EXP 4: HALF SUBTRACTOR & FULL SUBTRACTOR */
      {
        id: 'exp4', title: 'Exp 4: Half Subtractor & Full Subtractor',
        subtitle: 'Implement Half & Full Subtractor (A − B − Bin) using 7486, 7408, 7432, and 7404.',
        type: 'combinational',
        ics: [
          { slot: 1, id: '7486', role: 'XOR (Diff)' }, { slot: 2, id: '7408', role: 'AND (Borrow)' },
          { slot: 3, id: '7432', role: 'OR (Bout)' },  { slot: 4, id: '7404', role: 'NOT (Inverts)' }
        ],
        equations: 'HS: Diff = A⊕B (out-1), Bout = A\'·B (out-2)\nFS: Diff = A⊕B⊕Bin (out-3), Bout = A\'·B + (A⊕B)\'·Bin (out-4)',
        warningNote: 'All 4 ICs are 14-pin DIPs (VCC → ZIF p16, GND → ZIF p7).',
        wires: pwr(1, '7486').concat(pwr(2, '7408'), pwr(3, '7432'), pwr(4, '7404'), [
          { from: 'in-1', to: p(1, '7486', 1), color: COLORS.BLUE, desc: 'A → 7486 1A' },
          { from: 'in-2', to: p(1, '7486', 2), color: COLORS.GREEN, desc: 'B → 7486 1B' },
          { from: p(1, '7486', 3), to: 'out-1', color: COLORS.YELLOW, desc: '7486 1Y → out-1 (HS Diff)' },
          { from: 'in-1', to: p(4, '7404', 1), color: COLORS.BLUE, desc: 'A → 7404 1A (A\')' },
          { from: p(4, '7404', 2), to: p(2, '7408', 1), color: COLORS.PURPLE, desc: 'A\' → 7408 1A' },
          { from: 'in-2', to: p(2, '7408', 2), color: COLORS.GREEN, desc: 'B → 7408 1B' },
          { from: p(2, '7408', 3), to: 'out-2', color: COLORS.ORANGE, desc: '7408 1Y → out-2 (HS Bout)' },
          { from: p(1, '7486', 3), to: p(1, '7486', 4), color: COLORS.YELLOW, desc: 'A⊕B → 7486 2A' },
          { from: 'in-3', to: p(1, '7486', 5), color: COLORS.WHITE, desc: 'Bin (in-3) → 7486 2B' },
          { from: p(1, '7486', 6), to: 'out-3', color: COLORS.YELLOW, desc: '7486 2Y → out-3 (FS Diff)' },
          { from: p(1, '7486', 3), to: p(4, '7404', 3), color: COLORS.YELLOW, desc: 'A⊕B → 7404 2A' },
          { from: p(4, '7404', 4), to: p(2, '7408', 4), color: COLORS.PURPLE, desc: '(A⊕B)\' → 7408 2A' },
          { from: 'in-3', to: p(2, '7408', 5), color: COLORS.WHITE, desc: 'Bin → 7408 2B' },
          { from: p(2, '7408', 3), to: p(3, '7432', 1), color: COLORS.ORANGE, desc: 'A\'·B → 7432 1A' },
          { from: p(2, '7408', 6), to: p(3, '7432', 2), color: COLORS.ORANGE, desc: '(A⊕B)\'·Bin → 7432 1B' },
          { from: p(3, '7432', 3), to: 'out-4', color: COLORS.WHITE, desc: '7432 1Y → out-4 (FS Bout)' }
        ]),
        inputCols: [{ sw: 1, label: 'A' }, { sw: 2, label: 'B' }, { sw: 3, label: 'Bin' }],
        outputCols: [{ out: 1, label: 'HS_D' }, { out: 2, label: 'HS_B' }, { out: 3, label: 'FS_D' }, { out: 4, label: 'FS_B' }],
        testVectors: [
          { inputs: [0,0,0], expected: ['0','0','0','0'] }, { inputs: [0,0,1], expected: ['0','0','1','1'] },
          { inputs: [0,1,0], expected: ['1','1','1','1'] }, { inputs: [0,1,1], expected: ['1','1','0','1'] },
          { inputs: [1,0,0], expected: ['1','0','1','0'] }, { inputs: [1,0,1], expected: ['1','0','0','0'] },
          { inputs: [1,1,0], expected: ['0','0','0','0'] }, { inputs: [1,1,1], expected: ['0','0','1','1'] }
        ]
      },

      /* EXP 5: 4-BIT BINARY TO GRAY CODE CONVERTER */
      {
        id: 'exp5', title: 'Exp 5: 4-Bit Binary to Gray Code Converter',
        subtitle: 'Convert 4-bit Binary (in-1..in-4 = B3..B0) to Gray Code (out-1..out-4 = G3..G0) with 7486.',
        type: 'combinational',
        ics: [{ slot: 1, id: '7486', role: 'Quad 2-In XOR' }],
        equations: 'G3 = B3 (out-1) | G2 = B3⊕B2 (out-2)\nG1 = B2⊕B1 (out-3) | G0 = B1⊕B0 (out-4)',
        warningNote: '14-pin 7486 Gate 3 (IC Pins 9,10→8) maps to ZIF Pins 11,12→10.',
        wires: pwr(1, '7486').concat([
          { from: 'in-1', to: 'out-1', color: COLORS.YELLOW, desc: 'G3 = B3: in-1 → out-1' },
          { from: 'in-1', to: p(1, '7486', 1), color: COLORS.BLUE, desc: 'B3 → 7486 1A' },
          { from: 'in-2', to: p(1, '7486', 2), color: COLORS.GREEN, desc: 'B2 → 7486 1B' },
          { from: p(1, '7486', 3), to: 'out-2', color: COLORS.YELLOW, desc: 'G2 (1Y) → out-2' },
          { from: 'in-2', to: p(1, '7486', 4), color: COLORS.GREEN, desc: 'B2 → 7486 2A' },
          { from: 'in-3', to: p(1, '7486', 5), color: COLORS.ORANGE, desc: 'B1 → 7486 2B' },
          { from: p(1, '7486', 6), to: 'out-3', color: COLORS.YELLOW, desc: 'G1 (2Y) → out-3' },
          { from: 'in-3', to: p(1, '7486', 9), color: COLORS.ORANGE, desc: 'B1 → 7486 3A (Pin 9 / ZIF 11)' },
          { from: 'in-4', to: p(1, '7486', 10), color: COLORS.PURPLE, desc: 'B0 → 7486 3B (Pin 10 / ZIF 12)' },
          { from: p(1, '7486', 8), to: 'out-4', color: COLORS.YELLOW, desc: 'G0 (3Y Pin 8 / ZIF 10) → out-4' }
        ]),
        inputCols: [{ sw: 1, label: 'B3' }, { sw: 2, label: 'B2' }, { sw: 3, label: 'B1' }, { sw: 4, label: 'B0' }],
        outputCols: [{ out: 1, label: 'G3' }, { out: 2, label: 'G2' }, { out: 3, label: 'G1' }, { out: 4, label: 'G0' }],
        testVectors: [
          { inputs: [0,0,0,0], expected: ['0','0','0','0'] }, { inputs: [0,0,0,1], expected: ['0','0','0','1'] },
          { inputs: [0,0,1,0], expected: ['0','0','1','1'] }, { inputs: [0,0,1,1], expected: ['0','0','1','0'] },
          { inputs: [0,1,0,0], expected: ['0','1','1','0'] }, { inputs: [0,1,0,1], expected: ['0','1','1','1'] },
          { inputs: [0,1,1,0], expected: ['0','1','0','1'] }, { inputs: [0,1,1,1], expected: ['0','1','0','0'] },
          { inputs: [1,0,0,0], expected: ['1','1','0','0'] }, { inputs: [1,0,0,1], expected: ['1','1','0','1'] },
          { inputs: [1,0,1,0], expected: ['1','1','1','1'] }, { inputs: [1,0,1,1], expected: ['1','1','1','0'] },
          { inputs: [1,1,0,0], expected: ['1','0','1','0'] }, { inputs: [1,1,0,1], expected: ['1','0','1','1'] },
          { inputs: [1,1,1,0], expected: ['1','0','0','1'] }, { inputs: [1,1,1,1], expected: ['1','0','0','0'] }
        ]
      },

      /* EXP 6: 4-BIT PARALLEL BINARY ADDER (7483) */
      {
        id: 'exp6', title: 'Exp 6: 4-Bit Parallel Binary Adder (7483)',
        subtitle: 'Add A + B + C0 with 7483 (center power VCC=5, GND=12), viewing Sum on LEDs 1–4, Carry on LED 5, and BCD1.',
        type: 'combinational',
        ics: [{ slot: 1, id: '7483', role: '4-Bit Adder (16-Pin)' }],
        equations: '{C4, S4, S3, S2, S1} = A4A3A2A1 + B4B3B2B1 + C0\nSum: S1..S4 → out-1..out-4 & bcd1-A..D | Carry C4 → out-5',
        warningNote: 'CENTER POWER (7483): VCC = Pin 5, GND = Pin 12!',
        wires: pwr(1, '7483').concat([
          { from: 'in-1', to: p(1, '7483', 1), color: COLORS.BLUE, desc: 'A4 MSB (in-1) → 7483 A4 (Pin 1)' },
          { from: 'in-2', to: p(1, '7483', 3), color: COLORS.BLUE, desc: 'A3 (in-2) → 7483 A3 (Pin 3)' },
          { from: 'in-3', to: p(1, '7483', 8), color: COLORS.BLUE, desc: 'A2 (in-3) → 7483 A2 (Pin 8)' },
          { from: 'in-4', to: p(1, '7483', 10), color: COLORS.BLUE, desc: 'A1 LSB (in-4) → 7483 A1 (Pin 10)' },
          { from: 'in-5', to: p(1, '7483', 16), color: COLORS.GREEN, desc: 'B4 MSB (in-5) → 7483 B4 (Pin 16)' },
          { from: 'in-6', to: p(1, '7483', 4), color: COLORS.GREEN, desc: 'B3 (in-6) → 7483 B3 (Pin 4)' },
          { from: 'in-7', to: p(1, '7483', 7), color: COLORS.GREEN, desc: 'B2 (in-7) → 7483 B2 (Pin 7)' },
          { from: 'in-8', to: p(1, '7483', 11), color: COLORS.GREEN, desc: 'B1 LSB (in-8) → 7483 B1 (Pin 11)' },
          { from: 'in-9', to: p(1, '7483', 13), color: COLORS.PURPLE, desc: 'C0 (in-9) → 7483 C0 (Pin 13)' },
          { from: p(1, '7483', 9), to: 'out-1', color: COLORS.YELLOW, desc: 'S1 LSB (Pin 9) → out-1' },
          { from: p(1, '7483', 6), to: 'out-2', color: COLORS.YELLOW, desc: 'S2 (Pin 6) → out-2' },
          { from: p(1, '7483', 2), to: 'out-3', color: COLORS.YELLOW, desc: 'S3 (Pin 2) → out-3' },
          { from: p(1, '7483', 15), to: 'out-4', color: COLORS.YELLOW, desc: 'S4 MSB (Pin 15) → out-4' },
          { from: p(1, '7483', 14), to: 'out-5', color: COLORS.ORANGE, desc: 'C4 Carry (Pin 14) → out-5' },
          { from: p(1, '7483', 9), to: 'bcd1-A', color: COLORS.WHITE, desc: 'S1 → bcd1-A (1)' },
          { from: p(1, '7483', 6), to: 'bcd1-B', color: COLORS.WHITE, desc: 'S2 → bcd1-B (2)' },
          { from: p(1, '7483', 2), to: 'bcd1-C', color: COLORS.WHITE, desc: 'S3 → bcd1-C (4)' },
          { from: p(1, '7483', 15), to: 'bcd1-D', color: COLORS.WHITE, desc: 'S4 → bcd1-D (8)' }
        ]),
        inputCols: [
          { sw: 1, label: 'A4' }, { sw: 2, label: 'A3' }, { sw: 3, label: 'A2' }, { sw: 4, label: 'A1' },
          { sw: 5, label: 'B4' }, { sw: 6, label: 'B3' }, { sw: 7, label: 'B2' }, { sw: 8, label: 'B1' }, { sw: 9, label: 'C0' }
        ],
        outputCols: [{ out: 1, label: 'S1' }, { out: 2, label: 'S2' }, { out: 3, label: 'S3' }, { out: 4, label: 'S4' }, { out: 5, label: 'C4' }],
        testVectors: [
          { inputs: [0,0,0,0, 0,0,0,0, 0], expected: ['0','0','0','0','0'] },
          { inputs: [0,0,1,1, 0,1,0,0, 0], expected: ['1','1','1','0','0'] },
          { inputs: [0,1,0,1, 0,1,0,0, 0], expected: ['1','0','0','1','0'] },
          { inputs: [0,1,0,1, 0,1,0,0, 1], expected: ['0','1','0','1','0'] },
          { inputs: [0,0,0,1, 1,1,1,1, 0], expected: ['0','0','0','0','1'] },
          { inputs: [1,0,1,0, 0,1,0,1, 0], expected: ['1','1','1','1','0'] },
          { inputs: [1,0,1,0, 0,1,0,1, 1], expected: ['0','0','0','0','1'] },
          { inputs: [1,1,0,0, 0,1,1,1, 0], expected: ['1','1','0','0','1'] },
          { inputs: [1,0,0,1, 1,0,0,1, 0], expected: ['0','1','0','0','1'] },
          { inputs: [1,1,1,1, 1,1,1,1, 0], expected: ['0','1','1','1','1'] },
          { inputs: [1,1,1,1, 1,1,1,1, 1], expected: ['1','1','1','1','1'] },
          { inputs: [0,0,0,0, 0,0,0,0, 1], expected: ['1','0','0','0','0'] }
        ]
      },

      /* EXP 7: 8:1 MULTIPLEXER (74151) */
      {
        id: 'exp7', title: 'Exp 7: 8-to-1 Multiplexer (74151)',
        subtitle: 'Select 1 of 8 channels with S2..S0, active-low strobe E\', and complementary Y / Y\' outputs.',
        type: 'combinational',
        ics: [{ slot: 1, id: '74151', role: '8:1 MUX (16-Pin)' }],
        equations: 'E\'=0: Y = D[S2S1S0], Y\' = Y\' | E\'=1: Y = 0, Y\' = 1\nD0..D5 = in-5..in-10 | D6 = +5V (1) | D7 = GND (0)',
        warningNote: '16-pin 74151 (VCC=16, GND=8). D6 is tied to +5V and D7 to GND so all 8 channels are testable with 10 switches.',
        wires: pwr(1, '74151').concat([
          { from: 'in-1', to: p(1, '74151', 9), color: COLORS.BLUE, desc: 'S2 (in-1) → 74151 S2 (Pin 9)' },
          { from: 'in-2', to: p(1, '74151', 10), color: COLORS.BLUE, desc: 'S1 (in-2) → 74151 S1 (Pin 10)' },
          { from: 'in-3', to: p(1, '74151', 11), color: COLORS.BLUE, desc: 'S0 (in-3) → 74151 S0 (Pin 11)' },
          { from: 'in-4', to: p(1, '74151', 7), color: COLORS.PURPLE, desc: 'E\' (in-4) → 74151 E\' (Pin 7)' },
          { from: 'in-5', to: p(1, '74151', 4), color: COLORS.GREEN, desc: 'D0 (in-5) → Pin 4' },
          { from: 'in-6', to: p(1, '74151', 3), color: COLORS.GREEN, desc: 'D1 (in-6) → Pin 3' },
          { from: 'in-7', to: p(1, '74151', 2), color: COLORS.GREEN, desc: 'D2 (in-7) → Pin 2' },
          { from: 'in-8', to: p(1, '74151', 1), color: COLORS.GREEN, desc: 'D3 (in-8) → Pin 1' },
          { from: 'in-9', to: p(1, '74151', 15), color: COLORS.GREEN, desc: 'D4 (in-9) → Pin 15' },
          { from: 'in-10', to: p(1, '74151', 14), color: COLORS.GREEN, desc: 'D5 (in-10) → Pin 14' },
          { from: 'pwr-5v', to: p(1, '74151', 13), color: COLORS.VCC, desc: 'D6 tied +5V → Pin 13' },
          { from: 'pwr-gnd-1', to: p(1, '74151', 12), color: COLORS.GND, desc: 'D7 tied GND → Pin 12' },
          { from: p(1, '74151', 5), to: 'out-1', color: COLORS.YELLOW, desc: 'Y (Pin 5) → out-1' },
          { from: p(1, '74151', 6), to: 'out-2', color: COLORS.ORANGE, desc: 'Y\' (Pin 6) → out-2' }
        ]),
        inputCols: [
          { sw: 1, label: 'S2' }, { sw: 2, label: 'S1' }, { sw: 3, label: 'S0' }, { sw: 4, label: 'E\'' },
          { sw: 5, label: 'D0' }, { sw: 6, label: 'D1' }, { sw: 7, label: 'D2' }, { sw: 8, label: 'D3' }, { sw: 9, label: 'D4' }, { sw: 10, label: 'D5' }
        ],
        outputCols: [{ out: 1, label: 'Y' }, { out: 2, label: 'Y\'' }],
        testVectors: [
          { inputs: [0,0,0, 1, 1,1,1,1,1,1], expected: ['0', '1'] },
          { inputs: [0,0,0, 0, 1,0,0,0,0,0], expected: ['1', '0'] },
          { inputs: [0,0,0, 0, 0,1,1,1,1,1], expected: ['0', '1'] },
          { inputs: [0,0,1, 0, 0,1,0,0,0,0], expected: ['1', '0'] },
          { inputs: [0,1,0, 0, 0,0,1,0,0,0], expected: ['1', '0'] },
          { inputs: [0,1,1, 0, 0,0,0,1,0,0], expected: ['1', '0'] },
          { inputs: [1,0,0, 0, 0,0,0,0,1,0], expected: ['1', '0'] },
          { inputs: [1,0,1, 0, 0,0,0,0,0,1], expected: ['1', '0'] },
          { inputs: [1,1,0, 0, 0,0,0,0,0,0], expected: ['1', '0'] },
          { inputs: [1,1,1, 0, 1,1,1,1,1,1], expected: ['0', '1'] }
        ]
      },

      /* EXP 8: 3:8 LINE DECODER (74138) */
      {
        id: 'exp8', title: 'Exp 8: 3-to-8 Line Decoder (74138)',
        subtitle: 'Decode 3-bit address CBA into 8 active-low outputs Y0\'..Y7\' with G1, G2A\', G2B\' enables.',
        type: 'combinational',
        ics: [{ slot: 1, id: '74138', role: '3:8 Decoder (16-Pin)' }],
        equations: 'Enabled iff G1=1 & G2A\'=0 & G2B\'=0 → Y[CBA]\' = 0, others = 1\nDisabled → all Y0\'..Y7\' = 1',
        warningNote: '16-pin 74138 (VCC=16, GND=8). Active-low outputs drive LEDs 1..8.',
        wires: pwr(1, '74138').concat([
          { from: 'in-1', to: p(1, '74138', 3), color: COLORS.BLUE, desc: 'C (in-1) → Pin 3' },
          { from: 'in-2', to: p(1, '74138', 2), color: COLORS.BLUE, desc: 'B (in-2) → Pin 2' },
          { from: 'in-3', to: p(1, '74138', 1), color: COLORS.BLUE, desc: 'A (in-3) → Pin 1' },
          { from: 'in-4', to: p(1, '74138', 6), color: COLORS.GREEN, desc: 'G1 (in-4) → Pin 6' },
          { from: 'in-5', to: p(1, '74138', 4), color: COLORS.PURPLE, desc: 'G2A\' (in-5) → Pin 4' },
          { from: 'in-6', to: p(1, '74138', 5), color: COLORS.PURPLE, desc: 'G2B\' (in-6) → Pin 5' },
          { from: p(1, '74138', 15), to: 'out-1', color: COLORS.YELLOW, desc: 'Y0\' (Pin 15) → out-1' },
          { from: p(1, '74138', 14), to: 'out-2', color: COLORS.YELLOW, desc: 'Y1\' (Pin 14) → out-2' },
          { from: p(1, '74138', 13), to: 'out-3', color: COLORS.YELLOW, desc: 'Y2\' (Pin 13) → out-3' },
          { from: p(1, '74138', 12), to: 'out-4', color: COLORS.YELLOW, desc: 'Y3\' (Pin 12) → out-4' },
          { from: p(1, '74138', 11), to: 'out-5', color: COLORS.ORANGE, desc: 'Y4\' (Pin 11) → out-5' },
          { from: p(1, '74138', 10), to: 'out-6', color: COLORS.ORANGE, desc: 'Y5\' (Pin 10) → out-6' },
          { from: p(1, '74138', 9), to: 'out-7', color: COLORS.ORANGE, desc: 'Y6\' (Pin 9) → out-7' },
          { from: p(1, '74138', 7), to: 'out-8', color: COLORS.ORANGE, desc: 'Y7\' (Pin 7) → out-8' }
        ]),
        inputCols: [
          { sw: 1, label: 'C' }, { sw: 2, label: 'B' }, { sw: 3, label: 'A' },
          { sw: 4, label: 'G1' }, { sw: 5, label: 'G2A\'' }, { sw: 6, label: 'G2B\'' }
        ],
        outputCols: [
          { out: 1, label: 'Y0\'' }, { out: 2, label: 'Y1\'' }, { out: 3, label: 'Y2\'' }, { out: 4, label: 'Y3\'' },
          { out: 5, label: 'Y4\'' }, { out: 6, label: 'Y5\'' }, { out: 7, label: 'Y6\'' }, { out: 8, label: 'Y7\'' }
        ],
        testVectors: [
          { inputs: [0,0,0, 0,0,0], expected: ['1','1','1','1','1','1','1','1'] },
          { inputs: [0,0,0, 1,1,0], expected: ['1','1','1','1','1','1','1','1'] },
          { inputs: [0,0,0, 1,0,1], expected: ['1','1','1','1','1','1','1','1'] },
          { inputs: [0,0,0, 1,0,0], expected: ['0','1','1','1','1','1','1','1'] },
          { inputs: [0,0,1, 1,0,0], expected: ['1','0','1','1','1','1','1','1'] },
          { inputs: [0,1,0, 1,0,0], expected: ['1','1','0','1','1','1','1','1'] },
          { inputs: [0,1,1, 1,0,0], expected: ['1','1','1','0','1','1','1','1'] },
          { inputs: [1,0,0, 1,0,0], expected: ['1','1','1','1','0','1','1','1'] },
          { inputs: [1,0,1, 1,0,0], expected: ['1','1','1','1','1','0','1','1'] },
          { inputs: [1,1,0, 1,0,0], expected: ['1','1','1','1','1','1','0','1'] },
          { inputs: [1,1,1, 1,0,0], expected: ['1','1','1','1','1','1','1','0'] }
        ]
      },

      /* EXP 9: CLOCKED D (7474) & JK (7476) FLIP-FLOPS (SLOT-AGNOSTIC!) */
      {
        id: 'exp9', title: 'Exp 9: Clocked D (7474) & JK (7476) Flip-Flops',
        subtitle: 'Verify positive-edge D-FF (7474) and negative-edge JK-FF (7476) using MONO PULSE (works in any slot!).',
        type: 'sequential',
        ics: [{ slot: 1, id: '7474', role: 'Dual +Edge D-FF' }, { slot: 2, id: '7476', role: 'Dual -Edge JK-FF' }],
        equations: '7474 (+Edge): Q ← D on mono-hi (0→1)\n7476 (-Edge): JK = 00 Hold | 01 Reset | 10 Set | 11 Toggle on mono-lo (1→0)',
        warningNote: '7476 CENTER POWER: VCC=Pin 5, GND=Pin 13! Tie active-low PRE\' & CLR\' to +5V. Guided check automatically detects whichever slots hold 7474 & 7476.',
        wires: pwr(1, '7474').concat(pwr(2, '7476'), [
          { from: 'zif-1-vcc', to: p(1, '7474', 4), color: COLORS.VCC, desc: '7474 1PRE\' → +5V' },
          { from: 'zif-1-vcc', to: p(1, '7474', 1), color: COLORS.VCC, desc: '7474 1CLR\' → +5V' },
          { from: 'in-1', to: p(1, '7474', 2), color: COLORS.BLUE, desc: 'D (in-1) → 7474 1D (Pin 2)' },
          { from: 'mono-hi', to: p(1, '7474', 3), color: COLORS.YELLOW, desc: 'mono-hi → 7474 1CLK (Pin 3)' },
          { from: p(1, '7474', 5), to: 'out-1', color: COLORS.GREEN, desc: '7474 1Q (Pin 5) → out-1' },
          { from: p(1, '7474', 6), to: 'out-2', color: COLORS.ORANGE, desc: '7474 1Q\' (Pin 6) → out-2' },
          { from: 'zif-2-vcc', to: p(2, '7476', 2), color: COLORS.VCC, desc: '7476 1PRE\' → +5V' },
          { from: 'zif-2-vcc', to: p(2, '7476', 3), color: COLORS.VCC, desc: '7476 1CLR\' → +5V' },
          { from: 'in-2', to: p(2, '7476', 4), color: COLORS.BLUE, desc: 'J (in-2) → 7476 1J (Pin 4)' },
          { from: 'in-3', to: p(2, '7476', 16), color: COLORS.PURPLE, desc: 'K (in-3) → 7476 1K (Pin 16)' },
          { from: 'mono-lo', to: p(2, '7476', 1), color: COLORS.YELLOW, desc: 'mono-lo → 7476 1CLK (Pin 1)' },
          { from: p(2, '7476', 15), to: 'out-3', color: COLORS.GREEN, desc: '7476 1Q (Pin 15) → out-3' },
          { from: p(2, '7476', 14), to: 'out-4', color: COLORS.ORANGE, desc: '7476 1Q\' (Pin 14) → out-4' }
        ]),
        inputCols: [{ sw: 1, label: 'D' }, { sw: 2, label: 'J' }, { sw: 3, label: 'K' }, { sw: 0, label: 'MONO' }],
        outputCols: [{ out: 1, label: '7474 Q' }, { out: 2, label: '7474 Q\'' }, { out: 3, label: '7476 Q' }, { out: 4, label: '7476 Q\'' }],
        testVectors: [
          { inputs: [0, 0, 0, 'Pulse'], expected: ['0', '1', 'Hold', 'Hold'] },
          { inputs: [1, 1, 0, 'Pulse'], expected: ['1', '0', '1', '0'] },
          { inputs: [0, 0, 1, 'Pulse'], expected: ['0', '1', '0', '1'] },
          { inputs: [1, 1, 1, 'Pulse'], expected: ['1', '0', 'Toggle', 'Toggle\''] }
        ],
        guidedSteps: [
          {
            id: 'g9-1', title: 'Step 1: Power ON, 7474 & 7476 Powered (Any Slot) & PRE\'/CLR\' High',
            instruction: 'Turn POWER ON, seat 7474 & 7476 in any two ZIF slots with valid VCC/GND, and tie active-low PRE\'/CLR\' HIGH (1).',
            check: function (st) {
              const s74 = findSlotByIc(st, '7474'), s76 = findSlotByIc(st, '7476');
              if (!st.powerOn || !s74 || !s76 || !st.icPowerStatus[s74] || !st.icPowerStatus[s76]) return false;
              return st.nodeStates[icSock(s74, '7474', 1)] === '1' && st.nodeStates[icSock(s74, '7474', 4)] === '1' &&
                st.nodeStates[icSock(s76, '7476', 2)] === '1' && st.nodeStates[icSock(s76, '7476', 3)] === '1';
            },
            failHint: 'Ensure POWER ON, both 7474 and 7476 show PWR OK, and PRE\'/CLR\' pins are HIGH (+5V).'
          },
          {
            id: 'g9-2', title: 'Step 2: Latch D=1 & Set JK (J=1, K=0) via MONO PULSE',
            instruction: 'Set in-1=1 (D), in-2=1 (J), in-3=0 (K), then press MONO PULSE. Expect out-1=1 and out-3=1.',
            requiresPulse: true,
            check: function (st, ctx) {
              return ctx.pulseSeen && st.switches[1] === 1 && st.switches[2] === 1 && st.switches[3] === 0 &&
                st.outputs[1] === '1' && st.outputs[2] === '0' && st.outputs[3] === '1' && st.outputs[4] === '0';
            },
            failHint: 'Set in-1=1, in-2=1, in-3=0 and trigger MONO PULSE.'
          },
          {
            id: 'g9-3', title: 'Step 3: Latch D=0 & Toggle JK (1→0)',
            instruction: 'Set in-1=0 (D), in-2=1 (J), in-3=1 (K), then press MONO PULSE. Expect out-1=0 and out-3=0.',
            requiresPulse: true,
            check: function (st, ctx) {
              return ctx.pulseSeen && st.switches[1] === 0 && st.switches[2] === 1 && st.switches[3] === 1 &&
                st.outputs[1] === '0' && st.outputs[2] === '1' && st.outputs[3] === '0' && st.outputs[4] === '1';
            },
            failHint: 'Set in-1=0, in-2=1, in-3=1 and trigger MONO PULSE.'
          },
          {
            id: 'g9-4', title: 'Step 4: Toggle JK Back (0→1)',
            instruction: 'Keep J=1, K=1 and press MONO PULSE once more. Expect 7476 Q (out-3) to toggle back to 1.',
            requiresPulse: true,
            check: function (st, ctx) {
              return ctx.pulseSeen && st.switches[2] === 1 && st.switches[3] === 1 && st.outputs[3] === '1' && st.outputs[4] === '0';
            },
            failHint: 'Keep in-2=1, in-3=1 and trigger MONO PULSE.'
          }
        ]
      },

      /* EXP 10: 4-BIT UNIVERSAL SHIFT REGISTER (7495) (SLOT-AGNOSTIC!) */
      {
        id: 'exp10', title: 'Exp 10: 4-Bit Universal Shift Register (7495)',
        subtitle: 'Parallel Load (M=1, CP2 ↓) and Serial Right-Shift (M=0, CP1 ↓) with Q0..Q3 on LEDs 1–4 & BCD1.',
        type: 'sequential',
        ics: [{ slot: 1, id: '7495', role: '4-Bit Shift Reg (14-Pin)' }],
        equations: 'M=1, CP2 ↓: Q0..Q3 ← P0..P3 | M=0, CP1 ↓: Q0←DS, Q1←Q0, Q2←Q1, Q3←Q2',
        warningNote: '14-pin 7495 pins 8..14 shift by +2 in the 16-pin ZIF bay! Guided check detects 7495 in any ZIF slot.',
        wires: pwr(1, '7495').concat([
          { from: 'in-1', to: p(1, '7495', 6), color: COLORS.PURPLE, desc: 'Mode M (in-1) → Pin 6' },
          { from: 'in-2', to: p(1, '7495', 1), color: COLORS.BLUE, desc: 'DS (in-2) → Pin 1' },
          { from: 'in-3', to: p(1, '7495', 2), color: COLORS.GREEN, desc: 'P0 (in-3) → Pin 2' },
          { from: 'in-4', to: p(1, '7495', 3), color: COLORS.GREEN, desc: 'P1 (in-4) → Pin 3' },
          { from: 'in-5', to: p(1, '7495', 4), color: COLORS.GREEN, desc: 'P2 (in-5) → Pin 4' },
          { from: 'in-6', to: p(1, '7495', 5), color: COLORS.GREEN, desc: 'P3 (in-6) → Pin 5' },
          { from: 'mono-lo', to: p(1, '7495', 8), color: COLORS.YELLOW, desc: 'mono-lo → CP2 (Pin 8 / ZIF 10)' },
          { from: 'mono-lo', to: p(1, '7495', 9), color: COLORS.YELLOW, desc: 'mono-lo → CP1 (Pin 9 / ZIF 11)' },
          { from: p(1, '7495', 13), to: 'out-1', color: COLORS.ORANGE, desc: 'Q0 (Pin 13 / ZIF 15) → out-1' },
          { from: p(1, '7495', 12), to: 'out-2', color: COLORS.ORANGE, desc: 'Q1 (Pin 12 / ZIF 14) → out-2' },
          { from: p(1, '7495', 11), to: 'out-3', color: COLORS.ORANGE, desc: 'Q2 (Pin 11 / ZIF 13) → out-3' },
          { from: p(1, '7495', 10), to: 'out-4', color: COLORS.ORANGE, desc: 'Q3 (Pin 10 / ZIF 12) → out-4' },
          { from: p(1, '7495', 13), to: 'bcd1-A', color: COLORS.WHITE, desc: 'Q0 → bcd1-A (1)' },
          { from: p(1, '7495', 12), to: 'bcd1-B', color: COLORS.WHITE, desc: 'Q1 → bcd1-B (2)' },
          { from: p(1, '7495', 11), to: 'bcd1-C', color: COLORS.WHITE, desc: 'Q2 → bcd1-C (4)' },
          { from: p(1, '7495', 10), to: 'bcd1-D', color: COLORS.WHITE, desc: 'Q3 → bcd1-D (8)' }
        ]),
        inputCols: [
          { sw: 1, label: 'M' }, { sw: 2, label: 'DS' }, { sw: 3, label: 'P0' }, { sw: 4, label: 'P1' },
          { sw: 5, label: 'P2' }, { sw: 6, label: 'P3' }, { sw: 0, label: 'CLK' }
        ],
        outputCols: [{ out: 1, label: 'Q0' }, { out: 2, label: 'Q1' }, { out: 3, label: 'Q2' }, { out: 4, label: 'Q3' }],
        testVectors: [
          { inputs: [1, 0, 1, 0, 1, 0, 'Pulse'], expected: ['1', '0', '1', '0'] },
          { inputs: [0, 1, 1, 0, 1, 0, 'Pulse'], expected: ['1', '1', '0', '1'] },
          { inputs: [0, 0, 1, 0, 1, 0, 'Pulse'], expected: ['0', '1', '1', '0'] }
        ],
        guidedSteps: [
          {
            id: 'g10-1', title: 'Step 1: Verify Power ON & 7495 Seated (Any Slot)',
            instruction: 'Turn POWER ON and seat a powered 7495 in any ZIF slot.',
            check: function (st) { const s = findSlotByIc(st, '7495'); return Boolean(st.powerOn && s && st.icPowerStatus[s]); },
            failHint: 'Turn POWER ON and verify VCC/GND on the 7495.'
          },
          {
            id: 'g10-2', title: 'Step 2: Parallel Load 1010 (M=1)',
            instruction: 'Set in-1=1 (M), in-3=1, in-4=0, in-5=1, in-6=0 and press MONO PULSE. Expect Q0..Q3 = 1,0,1,0.',
            requiresPulse: true,
            check: function (st, ctx) {
              return ctx.pulseSeen && st.switches[1] === 1 &&
                st.outputs[1] === '1' && st.outputs[2] === '0' && st.outputs[3] === '1' && st.outputs[4] === '0';
            },
            failHint: 'Set in-1=1, in-3=1, in-4=0, in-5=1, in-6=0 and trigger MONO PULSE.'
          },
          {
            id: 'g10-3', title: 'Step 3: Serial Right-Shift DS=1 (M=0)',
            instruction: 'Set in-1=0 (M), in-2=1 (DS) and press MONO PULSE. Expect Q0..Q3 = 1,1,0,1.',
            requiresPulse: true,
            check: function (st, ctx) {
              return ctx.pulseSeen && st.switches[1] === 0 && st.switches[2] === 1 &&
                st.outputs[1] === '1' && st.outputs[2] === '1' && st.outputs[3] === '0' && st.outputs[4] === '1';
            },
            failHint: 'Set in-1=0, in-2=1 and trigger MONO PULSE.'
          },
          {
            id: 'g10-4', title: 'Step 4: Serial Right-Shift DS=0 (M=0)',
            instruction: 'Keep in-1=0, set in-2=0 (DS) and press MONO PULSE. Expect Q0..Q3 = 0,1,1,0 (BCD1 = 6).',
            requiresPulse: true,
            check: function (st, ctx) {
              return ctx.pulseSeen && st.switches[1] === 0 && st.switches[2] === 0 &&
                st.outputs[1] === '0' && st.outputs[2] === '1' && st.outputs[3] === '1' && st.outputs[4] === '0';
            },
            failHint: 'Set in-1=0, in-2=0 and trigger MONO PULSE.'
          }
        ]
      },

      /* EXP 11: 4-BIT MAGNITUDE COMPARATOR (7485) — NEW! */
      {
        id: 'exp11', title: 'Exp 11: 4-Bit Magnitude Comparator (7485)',
        subtitle: 'Compare 4-bit unsigned numbers A (in-1..in-4) and B (in-5..in-8) on LEDs 1–3 (A>B, A=B, A<B).',
        type: 'combinational',
        ics: [{ slot: 1, id: '7485', role: '4-Bit Comparator (16-Pin)' }],
        equations: 'A = A3A2A1A0 (in-1..in-4) | B = B3B2B1B0 (in-5..in-8)\nCascade tied for single-stage: I_A=B = 1 (+5V), I_A>B = 0, I_A<B = 0\nOutputs: O_A>B → out-1 | O_A=B → out-2 | O_A<B → out-3',
        warningNote: '16-pin 7485 (VCC=16, GND=8). For standalone 4-bit comparison, tie Pin 3 (I_A=B) to +5V and Pins 2 & 4 (I_A<B, I_A>B) to GND!',
        wires: pwr(1, '7485').concat([
          // Cascade inputs
          { from: 'zif-1-vcc', to: p(1, '7485', 3), color: COLORS.VCC, desc: 'I_A=B (Pin 3) tied HIGH (+5V)' },
          { from: 'zif-1-gnd', to: p(1, '7485', 2), color: COLORS.GND, desc: 'I_A<B (Pin 2) tied LOW (GND)' },
          { from: 'zif-1-gnd', to: p(1, '7485', 4), color: COLORS.GND, desc: 'I_A>B (Pin 4) tied LOW (GND)' },
          // Word A (A3..A0)
          { from: 'in-1', to: p(1, '7485', 15), color: COLORS.BLUE, desc: 'A3 MSB (in-1) → 7485 A3 (Pin 15)' },
          { from: 'in-2', to: p(1, '7485', 13), color: COLORS.BLUE, desc: 'A2 (in-2) → 7485 A2 (Pin 13)' },
          { from: 'in-3', to: p(1, '7485', 12), color: COLORS.BLUE, desc: 'A1 (in-3) → 7485 A1 (Pin 12)' },
          { from: 'in-4', to: p(1, '7485', 10), color: COLORS.BLUE, desc: 'A0 LSB (in-4) → 7485 A0 (Pin 10)' },
          // Word B (B3..B0)
          { from: 'in-5', to: p(1, '7485', 1), color: COLORS.GREEN, desc: 'B3 MSB (in-5) → 7485 B3 (Pin 1)' },
          { from: 'in-6', to: p(1, '7485', 14), color: COLORS.GREEN, desc: 'B2 (in-6) → 7485 B2 (Pin 14)' },
          { from: 'in-7', to: p(1, '7485', 11), color: COLORS.GREEN, desc: 'B1 (in-7) → 7485 B1 (Pin 11)' },
          { from: 'in-8', to: p(1, '7485', 9), color: COLORS.GREEN, desc: 'B0 LSB (in-8) → 7485 B0 (Pin 9)' },
          // Outputs
          { from: p(1, '7485', 5), to: 'out-1', color: COLORS.YELLOW, desc: 'O_A>B (Pin 5) → out-1' },
          { from: p(1, '7485', 6), to: 'out-2', color: COLORS.ORANGE, desc: 'O_A=B (Pin 6) → out-2' },
          { from: p(1, '7485', 7), to: 'out-3', color: COLORS.PURPLE, desc: 'O_A<B (Pin 7) → out-3' }
        ]),
        inputCols: [
          { sw: 1, label: 'A3' }, { sw: 2, label: 'A2' }, { sw: 3, label: 'A1' }, { sw: 4, label: 'A0' },
          { sw: 5, label: 'B3' }, { sw: 6, label: 'B2' }, { sw: 7, label: 'B1' }, { sw: 8, label: 'B0' }
        ],
        outputCols: [{ out: 1, label: 'A>B' }, { out: 2, label: 'A=B' }, { out: 3, label: 'A<B' }],
        testVectors: [
          { inputs: [0,0,0,0, 0,0,0,0], expected: ['0','1','0'] }, // 0 == 0
          { inputs: [0,0,0,1, 0,0,0,0], expected: ['1','0','0'] }, // 1 > 0
          { inputs: [0,0,0,0, 0,0,0,1], expected: ['0','0','1'] }, // 0 < 1
          { inputs: [0,1,0,1, 0,1,0,1], expected: ['0','1','0'] }, // 5 == 5
          { inputs: [1,0,0,0, 0,1,1,1], expected: ['1','0','0'] }, // 8 > 7
          { inputs: [0,1,1,1, 1,0,0,0], expected: ['0','0','1'] }, // 7 < 8
          { inputs: [1,0,1,0, 1,0,0,1], expected: ['1','0','0'] }, // 10 > 9
          { inputs: [1,0,0,1, 1,0,1,0], expected: ['0','0','1'] }, // 9 < 10
          { inputs: [1,1,1,1, 1,1,1,1], expected: ['0','1','0'] }, // 15 == 15
          { inputs: [1,1,1,0, 1,1,1,1], expected: ['0','0','1'] }  // 14 < 15
        ]
      },

      /* EXP 12: DECADE RIPPLE COUNTER (7490) WIRED TO BCD 7-SEGMENT DISPLAY — NEW! */
      {
        id: 'exp12', title: 'Exp 12: Decade Ripple Counter (7490 → BCD Display)',
        subtitle: 'Configure 7490 (QA→CKB) as a BCD Mod-10 ripple counter driving LEDs 1–4 and the 7-segment BCD1 display (0–9).',
        type: 'sequential',
        ics: [{ slot: 1, id: '7490', role: 'Decade Counter (14-Pin)' }],
        equations: 'Mod-2 (CKA ↓ → QA) cascaded via QA(Pin 12) → CKB(Pin 1) into Mod-5 (QB,QC,QD)\nCounts 0→1→2→3→4→5→6→7→8→9→0 on BCD1 | R0(in-1)=1 resets to 0 | R9(in-2)=1 sets to 9',
        warningNote: 'CENTER POWER + 14-PIN SHIFT (7490): VCC = Pin 5 (ZIF p5), GND = Pin 10 (ZIF p12!), CKA = Pin 14 (ZIF p16!), QA = Pin 12 (ZIF p14!). Wire QA → CKB (Pin 1) for decade counting!',
        wires: pwr(1, '7490').concat([
          { from: 'in-1', to: p(1, '7490', 2), color: COLORS.BLUE, desc: 'Reset-0 (in-1) → R0(1) (Pin 2)' },
          { from: 'in-1', to: p(1, '7490', 3), color: COLORS.BLUE, desc: 'Reset-0 (in-1) → R0(2) (Pin 3)' },
          { from: 'in-2', to: p(1, '7490', 6), color: COLORS.PURPLE, desc: 'Set-9 (in-2) → R9(1) (Pin 6)' },
          { from: 'in-2', to: p(1, '7490', 7), color: COLORS.PURPLE, desc: 'Set-9 (in-2) → R9(2) (Pin 7)' },
          { from: 'mono-lo', to: p(1, '7490', 14), color: COLORS.YELLOW, desc: 'Clock (-Edge mono-lo) → CKA (Pin 14 / ZIF 16)' },
          { from: p(1, '7490', 12), to: p(1, '7490', 1), color: COLORS.GREEN, desc: 'Ripple link: QA (Pin 12 / ZIF 14) → CKB (Pin 1)' },
          { from: p(1, '7490', 12), to: 'out-1', color: COLORS.ORANGE, desc: 'QA LSB (Pin 12 / ZIF 14) → out-1' },
          { from: p(1, '7490', 9), to: 'out-2', color: COLORS.ORANGE, desc: 'QB (Pin 9 / ZIF 11) → out-2' },
          { from: p(1, '7490', 8), to: 'out-3', color: COLORS.ORANGE, desc: 'QC (Pin 8 / ZIF 10) → out-3' },
          { from: p(1, '7490', 11), to: 'out-4', color: COLORS.ORANGE, desc: 'QD MSB (Pin 11 / ZIF 13) → out-4' },
          { from: p(1, '7490', 12), to: 'bcd1-A', color: COLORS.WHITE, desc: 'QA → bcd1-A (1)' },
          { from: p(1, '7490', 9), to: 'bcd1-B', color: COLORS.WHITE, desc: 'QB → bcd1-B (2)' },
          { from: p(1, '7490', 8), to: 'bcd1-C', color: COLORS.WHITE, desc: 'QC → bcd1-C (4)' },
          { from: p(1, '7490', 11), to: 'bcd1-D', color: COLORS.WHITE, desc: 'QD → bcd1-D (8)' }
        ]),
        inputCols: [{ sw: 1, label: 'R0' }, { sw: 2, label: 'R9' }, { sw: 0, label: 'CKA (MONO)' }],
        outputCols: [{ out: 1, label: 'QA' }, { out: 2, label: 'QB' }, { out: 3, label: 'QC' }, { out: 4, label: 'QD' }],
        testVectors: [
          { inputs: [1, 0, '—'], expected: ['0', '0', '0', '0'] },
          { inputs: [0, 0, 'Pulse 1'], expected: ['1', '0', '0', '0'] },
          { inputs: [0, 0, 'Pulse 2'], expected: ['0', '1', '0', '0'] },
          { inputs: [0, 1, '—'], expected: ['1', '0', '0', '1'] },
          { inputs: [0, 0, 'Pulse 10'], expected: ['0', '0', '0', '0'] }
        ],
        guidedSteps: [
          {
            id: 'g12-1', title: 'Step 1: Verify Power ON & 7490 Seated (Any Slot) at Count 0',
            instruction: 'Ensure POWER ON is UP, 7490 (any ZIF slot) shows PWR OK, R0=0, R9=0, and BCD1 reads "0".',
            check: function (st) {
              const s = findSlotByIc(st, '7490');
              return Boolean(st.powerOn && s && st.icPowerStatus[s] && st.switches[1] === 0 && st.switches[2] === 0 && st.bcdDigits[1] === '0');
            },
            failHint: 'Turn POWER ON, ensure 7490 has VCC(5)/GND(10), R0=0, R9=0, and BCD1 shows 0.'
          },
          {
            id: 'g12-2', title: 'Step 2: Pulse Clock Once → Count 1 (QA=1)',
            instruction: 'Press MONO PULSE once (R0=0, R9=0). Expect BCD1 = "1" and out-1 = 1.',
            requiresPulse: true,
            check: function (st, ctx) { return ctx.pulseSeen && st.bcdDigits[1] === '1' && st.outputs[1] === '1'; },
            failHint: 'Keep in-1=0, in-2=0 and press MONO PULSE once to advance 0 → 1.'
          },
          {
            id: 'g12-3', title: 'Step 3: Pulse Clock Again → Ripple QA→CKB to Count 2 (QB=1)',
            instruction: 'Press MONO PULSE again! QA falls 1→0 and ripples into CKB so BCD1 becomes "2" (out-2=1).',
            requiresPulse: true,
            check: function (st, ctx) { return ctx.pulseSeen && st.bcdDigits[1] === '2' && st.outputs[2] === '1'; },
            failHint: 'Press MONO PULSE again so QA ripples to CKB (expect BCD1 = 2).'
          },
          {
            id: 'g12-4', title: 'Step 4: Set to 9 via R9 (in-2=1) & Roll Over 9 → 0',
            instruction: 'Flip in-2 (R9)=1 (BCD1 jumps to "9"), return in-2=0, then press MONO PULSE once to verify decade rollover 9 → 0!',
            requiresPulse: true,
            check: function (st, ctx) { return ctx.pulseSeen && st.switches[1] === 0 && st.switches[2] === 0 && st.bcdDigits[1] === '0'; },
            failHint: 'Set in-2=1 to load 9, set in-2=0, then trigger MONO PULSE to roll over 9 → 0.'
          }
        ]
      }
    ];
  }

  /* =========================================================================
   * 4. MODULE STATE
   * ========================================================================= */

  let EXPERIMENTS = [];
  let activeTab = 'labs'; // 'labs' | 'practice'
  let activeExpId = 'exp1';
  const checklistChecked = Object.create(null);
  let verificationResult = null;
  let guidedProgress = null;
  let selfTestReport = null;

  // Free Practice / Quick Gate Tester state
  let practiceIcId = '7408';
  let practiceSlot = 1;
  let practiceTestReport = null;

  let probeHudEl = null;
  let lastProbeHoverSocket = null;

  function getActiveExp() {
    for (let i = 0; i < EXPERIMENTS.length; i++) {
      if (EXPERIMENTS[i].id === activeExpId) return EXPERIMENTS[i];
    }
    return EXPERIMENTS[0];
  }

  function getSidebarMount() {
    return (global.TrainerUI && global.TrainerUI.getSidebarMount) ? global.TrainerUI.getSidebarMount() : document.getElementById('lab-sidebar');
  }

  function getModalMount() {
    return (global.TrainerUI && global.TrainerUI.getModalMount) ? global.TrainerUI.getModalMount() : document.getElementById('pinout-modal-root');
  }

  function toast(msg, type) {
    if (global.TrainerUI && typeof global.TrainerUI.showToast === 'function') global.TrainerUI.showToast(msg, type);
  }

  function initGuidedForExp(exp) {
    if (!exp || exp.type !== 'sequential') { guidedProgress = null; return; }
    guidedProgress = { expId: exp.id, stepIdx: 0, pulseSeen: false, prevMonoPressed: false, completed: false };
  }

  /* =========================================================================
   * 5. SLOT-AGNOSTIC VERIFICATION & REFERENCE LOADER
   * ========================================================================= */

  function runCombinationalVerification(exp) {
    if (!exp || exp.type !== 'combinational') return;
    if (!global.CircuitEngine.getState().powerOn) {
      global.CircuitEngine.setPower(true);
      toast('Main Power turned ON automatically for circuit verification.', 'ok');
    }

    const savedSwitches = {};
    for (let i = 1; i <= 10; i++) savedSwitches[i] = global.CircuitEngine.getState().switches[i];

    const rows = [];
    let passCount = 0;
    for (let r = 0; r < exp.testVectors.length; r++) {
      const vec = exp.testVectors[r];
      for (let c = 0; c < exp.inputCols.length; c++) {
        const swIdx = exp.inputCols[c].sw;
        if (swIdx >= 1 && swIdx <= 10) global.CircuitEngine.setSwitch(swIdx, vec.inputs[c]);
      }
      const st = global.CircuitEngine.evaluate();
      const actual = [];
      let rowOk = true;
      for (let o = 0; o < exp.outputCols.length; o++) {
        const val = st.outputs[exp.outputCols[o].out] || 'Z';
        actual.push(val);
        if (val !== vec.expected[o]) rowOk = false;
      }
      if (rowOk) passCount++;
      rows.push({ inputs: vec.inputs.slice(), expected: vec.expected.slice(), actual: actual, passed: rowOk });
    }

    for (let i = 1; i <= 10; i++) global.CircuitEngine.setSwitch(i, savedSwitches[i]);
    global.CircuitEngine.evaluate();

    verificationResult = { expId: exp.id, passed: passCount, total: rows.length, rows: rows };
    toast(passCount === rows.length ? (exp.title + ': ' + passCount + ' / ' + rows.length + ' PASSED!') : ('Verification: ' + passCount + ' / ' + rows.length + ' passed.'), passCount === rows.length ? 'ok' : 'warn');
    renderSidebar();
  }

  function loadReferenceSolution(exp) {
    if (!exp) return;
    if (typeof global.confirm === 'function' && !global.confirm('Load reference wiring for "' + exp.title + '"? This resets the board and replaces current ICs and wires.')) return;

    global.CircuitEngine.resetAll();
    exp.ics.forEach(function (icSpec) { global.CircuitEngine.insertIC(icSpec.slot, icSpec.id); });
    global.CircuitEngine.setPower(true);
    exp.wires.forEach(function (w) { global.CircuitEngine.addWire(w.from, w.to, w.color); });

    if (!checklistChecked[exp.id]) checklistChecked[exp.id] = {};
    for (let w = 0; w < exp.wires.length; w++) checklistChecked[exp.id][w] = true;

    verificationResult = null;
    initGuidedForExp(exp);
    if (global.TrainerUI && global.TrainerUI.render) global.TrainerUI.render();
    toast('Loaded reference solution for ' + exp.title + '.', 'ok');
    renderSidebar();
  }

  function evaluateGuidedProgress(state) {
    const exp = getActiveExp();
    if (!exp || exp.type !== 'sequential' || !guidedProgress || guidedProgress.expId !== exp.id || guidedProgress.completed) return false;
    const steps = exp.guidedSteps;
    if (guidedProgress.stepIdx >= steps.length) return false;

    if (state.monoPressed && !guidedProgress.prevMonoPressed) guidedProgress.pulseSeen = true;
    guidedProgress.prevMonoPressed = Boolean(state.monoPressed);

    const step = steps[guidedProgress.stepIdx];
    if (step.check(state, guidedProgress)) {
      guidedProgress.stepIdx++;
      guidedProgress.pulseSeen = false;
      if (guidedProgress.stepIdx >= steps.length) {
        guidedProgress.completed = true;
        toast(exp.title + ': All guided checks PASSED!', 'ok');
      } else {
        toast('Step ' + guidedProgress.stepIdx + ' verified! Proceed to Step ' + (guidedProgress.stepIdx + 1) + '.', 'ok');
      }
      return true;
    }
    return false;
  }

  /* =========================================================================
   * 6. FREE PRACTICE / QUICK GATE TESTER HELPERS
   * ========================================================================= */

  const QUICK_GATE_SPEC = {
    '7400':  { inputs: [1, 2], out: 3 },
    '7402':  { inputs: [2, 3], out: 1 },
    '7404':  { inputs: [1], out: 2 },
    '7408':  { inputs: [1, 2], out: 3 },
    '7410':  { inputs: [1, 2, 13], out: 12 },
    '7411':  { inputs: [1, 2, 13], out: 12 },
    '7420':  { inputs: [1, 2, 4, 5], out: 6 },
    '7421':  { inputs: [1, 2, 4, 5], out: 6 },
    '7427':  { inputs: [1, 2, 13], out: 12 },
    '7432':  { inputs: [1, 2], out: 3 },
    '7486':  { inputs: [1, 2], out: 3 },
    '74266': { inputs: [1, 2], out: 3 }
  };

  function insertAndAutoPowerPractice(icId, slot) {
    global.CircuitEngine.insertIC(slot, icId);
    const pw = powerWiresForSlot(slot, icId);
    global.CircuitEngine.addWire(pw[0].from, pw[0].to, pw[0].color);
    global.CircuitEngine.addWire(pw[1].from, pw[1].to, pw[1].color);
    global.CircuitEngine.setPower(true);
    toast('Seated & powered ' + icId + ' in SLOT ' + slot + '.', 'ok');
    renderSidebar();
  }

  function quickWireGate1(icId, slot) {
    const spec = QUICK_GATE_SPEC[icId];
    if (!spec) {
      insertAndAutoPowerPractice(icId, slot);
      toast(icId + ' seated & powered in SLOT ' + slot + '. Use Pinout Modal to wire its MSI/Sequential pins.', 'ok');
      return;
    }
    global.CircuitEngine.resetAll();
    global.CircuitEngine.insertIC(slot, icId);
    const pw = powerWiresForSlot(slot, icId);
    global.CircuitEngine.addWire(pw[0].from, pw[0].to, pw[0].color);
    global.CircuitEngine.addWire(pw[1].from, pw[1].to, pw[1].color);
    const wireColors = [COLORS.BLUE, COLORS.GREEN, COLORS.ORANGE, COLORS.PURPLE];
    spec.inputs.forEach(function (icPin, idx) {
      global.CircuitEngine.addWire('in-' + (idx + 1), icSock(slot, icId, icPin), wireColors[idx % wireColors.length]);
    });
    global.CircuitEngine.addWire(icSock(slot, icId, spec.out), 'out-1', COLORS.YELLOW);
    global.CircuitEngine.setPower(true);
    practiceTestReport = null;
    toast('Wired ' + icId + ' Gate 1 in SLOT ' + slot + ' → Sw 1..' + spec.inputs.length + ' & LED 1.', 'ok');
    renderSidebar();
  }

  function runQuickGateAutoTest(slot) {
    const st0 = global.CircuitEngine.getState();
    const icId = st0.slots[slot];
    const spec = icId ? QUICK_GATE_SPEC[icId] : null;
    const numInputs = spec ? spec.inputs.length : 2;
    if (!st0.powerOn) global.CircuitEngine.setPower(true);

    const savedSw = {};
    for (let i = 1; i <= 10; i++) savedSw[i] = global.CircuitEngine.getState().switches[i];

    const rows = [];
    const total = 1 << numInputs;
    let passCount = 0;

    for (let mask = 0; mask < total; mask++) {
      const vec = [];
      const evalInputs = {};
      for (let b = 0; b < numInputs; b++) {
        const bit = (mask >> (numInputs - 1 - b)) & 1;
        vec.push(bit);
        global.CircuitEngine.setSwitch(b + 1, bit);
        if (spec) evalInputs[spec.inputs[b]] = bit ? '1' : '0';
      }
      const st = global.CircuitEngine.evaluate();
      const actual = st.outputs[1] || 'Z';
      let expected = null;
      let ok = true;
      if (spec) {
        expected = global.IC_DATABASE[icId].evaluate(evalInputs, {})[spec.out];
        ok = actual === expected;
        if (ok) passCount++;
      }
      rows.push({ inputs: vec, expected: expected, actual: actual, passed: ok });
    }

    for (let i = 1; i <= 10; i++) global.CircuitEngine.setSwitch(i, savedSw[i]);
    global.CircuitEngine.evaluate();

    practiceTestReport = {
      slot: slot, icId: icId || 'Custom', numInputs: numInputs,
      hasExpected: Boolean(spec), passed: passCount, total: total, rows: rows
    };
    if (spec) {
      toast('Quick Gate Test (' + icId + ' in SLOT ' + slot + '): ' + passCount + '/' + total + ' PASSED!', passCount === total ? 'ok' : 'warn');
    } else {
      toast('Captured ' + total + '-row truth table from Sw 1..' + numInputs + ' → LED 1.', 'ok');
    }
    renderSidebar();
  }

  /* =========================================================================
   * 7. INTERACTIVE SVG IC PINOUT & TRUTH-TABLE MODAL (ALL 22 ICs)
   * ========================================================================= */

  function buildIcTruthRows(ic) {
    const id = ic.id;
    if (id === '7400') return [['A', 'B', 'Y'], ['0', '0', '1'], ['0', '1', '1'], ['1', '0', '1'], ['1', '1', '0']];
    if (id === '7402') return [['A', 'B', 'Y'], ['0', '0', '1'], ['0', '1', '0'], ['1', '0', '0'], ['1', '1', '0']];
    if (id === '7404') return [['A', 'Y'], ['0', '1'], ['1', '0']];
    if (id === '7408') return [['A', 'B', 'Y'], ['0', '0', '0'], ['0', '1', '0'], ['1', '0', '0'], ['1', '1', '1']];
    if (id === '7410') return [['A', 'B', 'C', 'Y'], ['Any 0', '—', '—', '1'], ['1', '1', '1', '0']];
    if (id === '7411') return [['A', 'B', 'C', 'Y'], ['Any 0', '—', '—', '0'], ['1', '1', '1', '1']];
    if (id === '7420') return [['A', 'B', 'C', 'D', 'Y'], ['Any 0', '—', '—', '—', '1'], ['1', '1', '1', '1', '0']];
    if (id === '7421') return [['A', 'B', 'C', 'D', 'Y'], ['Any 0', '—', '—', '—', '0'], ['1', '1', '1', '1', '1']];
    if (id === '7427') return [['A', 'B', 'C', 'Y'], ['0', '0', '0', '1'], ['Any 1', '—', '—', '0']];
    if (id === '7432') return [['A', 'B', 'Y'], ['0', '0', '0'], ['0', '1', '1'], ['1', '0', '1'], ['1', '1', '1']];
    if (id === '7486') return [['A', 'B', 'Y'], ['0', '0', '0'], ['0', '1', '1'], ['1', '0', '1'], ['1', '1', '0']];
    if (id === '74266') return [['A', 'B', 'Y (XNOR)'], ['0', '0', '1'], ['0', '1', '0'], ['1', '0', '0'], ['1', '1', '1']];
    if (id === '7483') return [['A', 'B', 'C0', 'S4..S1', 'C4'], ['0101', '0011', '0', '1000', '0'], ['1001', '1000', '0', '0001', '1'], ['1111', '1111', '1', '1111', '1']];
    if (id === '7485') return [['Compare', 'I_A>B', 'I_A<B', 'I_A=B', 'O_A>B', 'O_A=B', 'O_A<B'], ['A > B', 'X', 'X', 'X', '1', '0', '0'], ['A < B', 'X', 'X', 'X', '0', '0', '1'], ['A = B', '0', '0', '1', '0', '1', '0'], ['A = B', '1', '0', '0', '1', '0', '0'], ['A = B', '0', '1', '0', '0', '0', '1']];
    if (id === '74138') return [['G1', 'G2A\'', 'G2B\'', 'CBA', 'Outputs'], ['0/X', 'X/1', 'X/1', 'XXX', 'All Y\' = 1'], ['1', '0', '0', '000..111', 'Y[CBA]\' = 0']];
    if (id === '74139') return [['G\'', 'B', 'A', 'Y0\'', 'Y1\'', 'Y2\'', 'Y3\''], ['1', 'X', 'X', '1', '1', '1', '1'], ['0', '0', '0', '0', '1', '1', '1'], ['0', '0', '1', '1', '0', '1', '1'], ['0', '1', '0', '1', '1', '0', '1'], ['0', '1', '1', '1', '1', '1', '0']];
    if (id === '74151') return [['E\'', 'S2..S0', 'Y', 'Y\''], ['1', 'XXX', '0', '1'], ['0', '000..111', 'D[sel]', 'D[sel]\'']];
    if (id === '74153') return [['G\'', 'S1 S0', 'Y'], ['1', 'XX', '0'], ['0', '00..11', 'C[S1S0]']];
    if (id === '7474') return [['PRE\'', 'CLR\'', 'CLK', 'D', 'Q', 'Q\''], ['0', '1', 'X', 'X', '1', '0'], ['1', '0', 'X', 'X', '0', '1'], ['0', '0', 'X', 'X', '1', '1'], ['1', '1', '↑', 'D', 'D', 'D\'']];
    if (id === '7476') return [['PRE\'', 'CLR\'', 'CLK', 'J', 'K', 'Q'], ['0', '1', 'X', 'X', 'X', '1'], ['1', '0', 'X', 'X', 'X', '0'], ['1', '1', '↓', '0', '0', 'Hold'], ['1', '1', '↓', '0', '1', '0'], ['1', '1', '↓', '1', '0', '1'], ['1', '1', '↓', '1', '1', 'Toggle']];
    if (id === '7490') return [['R0(1,2)', 'R9(1,2)', 'CKA / CKB', 'QD QC QB QA'], ['X', '1, 1', 'X', '1 0 0 1 (9)'], ['1, 1', '0/X', 'X', '0 0 0 0 (0)'], ['0/X', '0/X', 'CKA ↓ (QA→CKB)', 'BCD 0..9 Ripple']];
    if (id === '7495') return [['M', 'CP1', 'CP2', 'Operation'], ['0', '↓', 'X', 'Shift Right (Q0←DS..Q3←Q2)'], ['1', 'X', '↓', 'Parallel Load (Q0..Q3←P0..P3)']];
    return [['Summary', ic.truthSummary]];
  }

  function svgEl(tag, attrs, text) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { node.setAttribute(k, String(attrs[k])); });
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function renderDipSvgDiagram(ic, slot, state) {
    const half = ic.pinsCount / 2, rowStep = 28, topPad = 32;
    const bodyHeight = half * rowStep + 18, svgHeight = topPad + bodyHeight + 24, svgWidth = 490;
    const chipX = 165, chipW = 160, chipY = topPad;
    const outputSet = new Set(ic.outputPins);

    const svg = svgEl('svg', { viewBox: '0 0 ' + svgWidth + ' ' + svgHeight, width: '100%', style: 'max-width:490px;height:auto;display:block;' });
    svg.appendChild(svgEl('rect', { x: chipX, y: chipY, width: chipW, height: bodyHeight, rx: 8, fill: '#1b2028', stroke: '#475569', 'stroke-width': 2 }));
    svg.appendChild(svgEl('path', { d: 'M ' + (chipX + chipW / 2 - 16) + ' ' + chipY + ' A 16 14 0 0 0 ' + (chipX + chipW / 2 + 16) + ' ' + chipY + ' Z', fill: '#0d1219', stroke: '#475569', 'stroke-width': 1.5 }));

    const tiCode = 'SN74LS' + ic.id.replace(/^74/, '') + 'N';
    svg.appendChild(svgEl('text', { x: chipX + chipW / 2, y: chipY + bodyHeight / 2 - 8, 'text-anchor': 'middle', fill: '#f1f5f9', 'font-family': 'monospace', 'font-size': 15, 'font-weight': 'bold' }, tiCode));
    svg.appendChild(svgEl('text', { x: chipX + chipW / 2, y: chipY + bodyHeight / 2 + 11, 'text-anchor': 'middle', fill: '#7dd3fc', 'font-family': 'sans-serif', 'font-size': 11, 'font-weight': '600' }, ic.shortName));
    svg.appendChild(svgEl('text', { x: chipX + chipW / 2, y: chipY + bodyHeight / 2 + 27, 'text-anchor': 'middle', fill: '#94a3b8', 'font-family': 'monospace', 'font-size': 10 }, ic.pinsCount + '-PIN DIP'));

    function pinColor(icPin, lbl) {
      if (icPin === ic.vccPin) return { fill: '#7f1d1d', stroke: '#ef4444', text: '#fecaca' };
      if (icPin === ic.gndPin) return { fill: '#1e293b', stroke: '#94a3b8', text: '#e2e8f0' };
      if (lbl === 'NC') return { fill: '#0f172a', stroke: '#475569', text: '#64748b' };
      if (outputSet.has(icPin)) return { fill: '#14532d', stroke: '#22c55e', text: '#bbf7d0' };
      return { fill: '#172554', stroke: '#3b82f6', text: '#bfdbfe' };
    }

    for (let row = 0; row < half; row++) {
      const cy = chipY + 18 + row * rowStep;
      const leftPin = row + 1, leftLbl = ic.pinLabels[leftPin] || '', leftZif = global.CircuitEngine.icPinToZifPin(ic.pinsCount, leftPin);
      const lc = pinColor(leftPin, leftLbl);
      svg.appendChild(svgEl('rect', { x: chipX - 18, y: cy - 5, width: 18, height: 10, rx: 1.5, fill: '#cbd5e1', stroke: '#475569', 'stroke-width': 1 }));
      svg.appendChild(svgEl('text', { x: chipX + 10, y: cy + 4, fill: '#94a3b8', 'font-family': 'monospace', 'font-size': 11, 'font-weight': 'bold' }, String(leftPin)));
      svg.appendChild(svgEl('rect', { x: 68, y: cy - 10, width: 74, height: 20, rx: 4, fill: lc.fill, stroke: lc.stroke, 'stroke-width': 1.2 }));
      svg.appendChild(svgEl('text', { x: 105, y: cy + 4, 'text-anchor': 'middle', fill: lc.text, 'font-family': 'monospace', 'font-size': 11, 'font-weight': 'bold' }, leftLbl));
      svg.appendChild(svgEl('text', { x: 60, y: cy + 4, 'text-anchor': 'end', fill: '#7dd3fc', 'font-family': 'monospace', 'font-size': 10 }, 'ZIF ' + leftZif));
      if (slot && state) {
        const stL = state.nodeStates['zif-' + slot + '-p' + leftZif] || 'Z';
        svg.appendChild(svgEl('circle', { cx: 12, cy: cy, r: 6, fill: stL === '1' ? '#22c55e' : (stL === '0' ? '#2563eb' : (stL === 'X' ? '#ef4444' : '#475569')) }));
      }

      const rightPin = ic.pinsCount - row, rightLbl = ic.pinLabels[rightPin] || '', rightZif = global.CircuitEngine.icPinToZifPin(ic.pinsCount, rightPin);
      const rc = pinColor(rightPin, rightLbl);
      svg.appendChild(svgEl('rect', { x: chipX + chipW, y: cy - 5, width: 18, height: 10, rx: 1.5, fill: '#cbd5e1', stroke: '#475569', 'stroke-width': 1 }));
      svg.appendChild(svgEl('text', { x: chipX + chipW - 10, y: cy + 4, 'text-anchor': 'end', fill: '#94a3b8', 'font-family': 'monospace', 'font-size': 11, 'font-weight': 'bold' }, String(rightPin)));
      svg.appendChild(svgEl('rect', { x: chipX + chipW + 24, y: cy - 10, width: 74, height: 20, rx: 4, fill: rc.fill, stroke: rc.stroke, 'stroke-width': 1.2 }));
      svg.appendChild(svgEl('text', { x: chipX + chipW + 61, y: cy + 4, 'text-anchor': 'middle', fill: rc.text, 'font-family': 'monospace', 'font-size': 11, 'font-weight': 'bold' }, rightLbl));
      svg.appendChild(svgEl('text', { x: chipX + chipW + 106, y: cy + 4, 'text-anchor': 'start', fill: '#7dd3fc', 'font-family': 'monospace', 'font-size': 10 }, 'ZIF ' + rightZif));
      if (slot && state) {
        const stR = state.nodeStates['zif-' + slot + '-p' + rightZif] || 'Z';
        svg.appendChild(svgEl('circle', { cx: svgWidth - 12, cy: cy, r: 6, fill: stR === '1' ? '#22c55e' : (stR === '0' ? '#2563eb' : (stR === 'X' ? '#ef4444' : '#475569')) }));
      }
    }
    return svg;
  }

  function closePinoutModal() {
    const mount = getModalMount();
    if (mount) mount.innerHTML = '';
  }

  function openPinoutModal(icId, slot) {
    const ic = global.IC_DATABASE[String(icId)];
    const mount = getModalMount();
    if (!ic || !mount) return;
    const state = global.CircuitEngine.getState();
    mount.innerHTML = '';

    const backdrop = document.createElement('div');
    backdrop.className = 'pinout-backdrop';
    backdrop.addEventListener('click', function (ev) { if (ev.target === backdrop) closePinoutModal(); });

    const modal = document.createElement('div');
    modal.className = 'pinout-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');

    const tiCode = 'SN74LS' + ic.id.replace(/^74/, '') + 'N';
    const header = document.createElement('div');
    header.className = 'pinout-modal-header';
    const tw = document.createElement('div');
    const h2 = document.createElement('h2');
    h2.className = 'pinout-modal-title';
    h2.textContent = tiCode + ' (' + ic.id + ') — ' + ic.name;
    const sub = document.createElement('div');
    sub.className = 'pinout-modal-sub';
    sub.textContent = ic.pinsCount + '-Pin DIP · VCC = Pin ' + ic.vccPin + ' (ZIF ' + global.CircuitEngine.icPinToZifPin(ic.pinsCount, ic.vccPin) +
      ') · GND = Pin ' + ic.gndPin + ' (ZIF ' + global.CircuitEngine.icPinToZifPin(ic.pinsCount, ic.gndPin) + ')' + (slot ? (' · SLOT ' + slot) : '');
    tw.appendChild(h2); tw.appendChild(sub);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button'; closeBtn.className = 'pinout-close-btn'; closeBtn.textContent = '×';
    closeBtn.addEventListener('click', closePinoutModal);
    header.appendChild(tw); header.appendChild(closeBtn);
    modal.appendChild(header);

    const body = document.createElement('div');
    body.className = 'pinout-modal-body';
    const svgWrap = document.createElement('div');
    svgWrap.className = 'labs-modal-svg-wrap';
    svgWrap.appendChild(renderDipSvgDiagram(ic, slot, state));
    body.appendChild(svgWrap);

    const desc = document.createElement('p'); desc.className = 'pinout-desc'; desc.textContent = ic.description;
    body.appendChild(desc);
    const truthDiv = document.createElement('div'); truthDiv.className = 'pinout-truth'; truthDiv.textContent = ic.truthSummary;
    body.appendChild(truthDiv);

    const rows = buildIcTruthRows(ic);
    if (rows.length > 1) {
      const tblWrap = document.createElement('div'); tblWrap.className = 'labs-modal-truth-wrap';
      const tbl = document.createElement('table'); tbl.className = 'labs-table';
      const thead = document.createElement('thead'); const htr = document.createElement('tr');
      rows[0].forEach(function (h) { const th = document.createElement('th'); th.textContent = h; htr.appendChild(th); });
      thead.appendChild(htr); tbl.appendChild(thead);
      const tbody = document.createElement('tbody');
      for (let r = 1; r < rows.length; r++) {
        const tr = document.createElement('tr');
        rows[r].forEach(function (c) { const td = document.createElement('td'); td.textContent = c; tr.appendChild(td); });
        tbody.appendChild(tr);
      }
      tbl.appendChild(tbody); tblWrap.appendChild(tbl); body.appendChild(tblWrap);
    }

    if (ic.pinsCount === 14) {
      const note = document.createElement('div');
      note.className = 'pinout-zif-note';
      note.textContent = '16-Pin ZIF Mapping: Top-aligned at Pin 1. IC Pins 1–7 → ZIF 1–7, ZIF 8 & 9 are N/C, IC Pins 8–14 → ZIF 10–16.';
      body.appendChild(note);
    }

    modal.appendChild(body);
    backdrop.appendChild(modal);
    mount.appendChild(backdrop);
  }

  /* =========================================================================
   * 8. LIVE LOGIC PROBE HUD & WORKSPACE SAVE / LOAD
   * ========================================================================= */

  function ensureProbeHud() {
    if (!probeHudEl) {
      probeHudEl = document.createElement('div');
      probeHudEl.id = 'labs-probe-hud';
      probeHudEl.className = 'labs-probe-hud hidden';
      document.body.appendChild(probeHudEl);
    }
    return probeHudEl;
  }

  function updateProbeHud(socketId, clientX, clientY) {
    const hud = ensureProbeHud();
    const isProbe = global.TrainerUI && global.TrainerUI.isProbeMode && global.TrainerUI.isProbeMode();
    const baseTooltip = document.getElementById('floating-tooltip');

    if (!isProbe || !socketId) {
      hud.classList.add('hidden');
      if (baseTooltip) baseTooltip.style.visibility = '';
      return;
    }
    const info = global.CircuitEngine.getSocketInfo(socketId);
    if (!info) { hud.classList.add('hidden'); if (baseTooltip) baseTooltip.style.visibility = ''; return; }
    if (baseTooltip) baseTooltip.style.visibility = 'hidden';

    hud.innerHTML = '';
    const top = document.createElement('div'); top.className = 'labs-probe-top';
    const sp = document.createElement('span'); sp.className = 'labs-probe-sock'; sp.textContent = info.socketId;
    const pill = document.createElement('span'); pill.className = 'labs-probe-pill st-' + info.state;
    pill.textContent = info.state === '1' ? 'HIGH 1' : (info.state === '0' ? 'LOW 0' : (info.state === 'X' ? 'SHORT X' : 'FLOAT Z'));
    top.appendChild(sp); top.appendChild(pill); hud.appendChild(top);

    const meta = document.createElement('div'); meta.className = 'labs-probe-meta';
    const l1 = info.icId ? ('<span class="labs-probe-ic">' + info.icId + ' · Pin ' + (info.icPin !== null ? info.icPin : 'N/C') + ' (' + (info.icPinLabel || 'N/C') + ')</span>') : info.label;
    meta.innerHTML = l1 + '<br>Net: ' + (info.netId || 'unassigned');
    hud.appendChild(meta);
    hud.classList.remove('hidden');

    const pad = 16;
    let left = clientX + pad, topPx = clientY + pad;
    const rect = hud.getBoundingClientRect();
    if (left + rect.width > global.innerWidth - 10) left = clientX - rect.width - pad;
    if (topPx + rect.height > global.innerHeight - 10) topPx = clientY - rect.height - pad;
    hud.style.left = Math.max(8, left) + 'px';
    hud.style.top = Math.max(8, topPx) + 'px';
  }

  function bindProbeHudListeners() {
    document.addEventListener('pointermove', function (ev) {
      const isProbe = global.TrainerUI && global.TrainerUI.isProbeMode && global.TrainerUI.isProbeMode();
      if (!isProbe) {
        if (lastProbeHoverSocket !== null) { lastProbeHoverSocket = null; updateProbeHud(null, 0, 0); }
        return;
      }
      const sid = (global.TrainerUI && typeof global.TrainerUI.resolveSocketAtPoint === 'function')
        ? global.TrainerUI.resolveSocketAtPoint(ev.clientX, ev.clientY, ev.target)
        : ((ev.target && ev.target.closest && ev.target.closest('[data-socket-id]')) ? ev.target.closest('[data-socket-id]').getAttribute('data-socket-id') : null);
      if (sid) { lastProbeHoverSocket = sid; updateProbeHud(lastProbeHoverSocket, ev.clientX, ev.clientY); }
      else { lastProbeHoverSocket = null; updateProbeHud(null, 0, 0); }
    });
  }

  function downloadCircuitJSON() {
    const blob = new Blob([global.CircuitEngine.exportJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'ddco-' + activeExpId + '.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('Saved circuit JSON file.', 'ok');
  }

  function uploadCircuitJSON() {
    const input = document.createElement('input'); input.type = 'file'; input.accept = '.json,application/json';
    input.addEventListener('change', function () {
      const file = input.files && input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        try {
          global.CircuitEngine.importJSON(String(reader.result));
          if (global.TrainerUI && global.TrainerUI.render) global.TrainerUI.render();
          toast('Loaded circuit from ' + file.name, 'ok');
        } catch (err) { toast('Failed to load JSON: ' + err.message, 'error'); }
      };
      reader.readAsText(file);
    });
    input.click();
  }

  function quickSaveLocal() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify({ expId: activeExpId, circuit: global.CircuitEngine.exportJSON() }));
      toast('Workspace quick-saved to browser storage.', 'ok');
    } catch (err) { toast('Quick Save unavailable: ' + err.message, 'error'); }
  }

  function quickRestoreLocal() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) { toast('No quick-saved workspace found.', 'warn'); return; }
      const parsed = JSON.parse(raw);
      if (parsed.expId) activeExpId = parsed.expId;
      global.CircuitEngine.importJSON(parsed.circuit);
      verificationResult = null;
      initGuidedForExp(getActiveExp());
      if (global.TrainerUI && global.TrainerUI.render) global.TrainerUI.render();
      renderSidebar();
      toast('Quick-saved workspace restored.', 'ok');
    } catch (err) { toast('Restore failed: ' + err.message, 'error'); }
  }

  function runSelfTestDiagnostics() {
    selfTestReport = global.CircuitEngine.runSelfTest();
    toast('22-IC Self-Test: ' + selfTestReport.passedCount + ' / ' + selfTestReport.total + ' PASSED (' + selfTestReport.durationMs + 'ms)', selfTestReport.passed ? 'ok' : 'error');
    renderSidebar();
  }

  /* =========================================================================
   * 9. SIDEBAR RENDERING (LAB MANUAL TAB + FREE PRACTICE TAB + DIAGNOSTICS)
   * ========================================================================= */

  function renderSelfTestCard(scroll) {
    if (!selfTestReport) return;
    const card = document.createElement('div'); card.className = 'labs-card';
    const sum = document.createElement('div');
    sum.className = 'labs-verify-summary ' + (selfTestReport.passed ? 'all-pass' : 'has-fail');
    sum.innerHTML = '<span>22-IC Engine Self-Test</span><span>' + selfTestReport.passedCount + ' / ' + selfTestReport.total + ' (' + selfTestReport.durationMs + 'ms)</span>';
    card.appendChild(sum);

    const ul = document.createElement('ul'); ul.className = 'labs-diag-list';
    selfTestReport.results.forEach(function (r) {
      const li = document.createElement('li');
      li.className = 'labs-diag-row ' + (r.passed ? 'pass' : 'fail');
      li.innerHTML = '<span>' + r.name + '</span><span>' + (r.passed ? 'PASS' : ('FAIL: ' + r.detail)) + '</span>';
      ul.appendChild(li);
    });
    card.appendChild(ul);
    scroll.appendChild(card);
  }

  function renderFreePracticeTab(scroll) {
    const state = global.CircuitEngine.getState();

    const card = document.createElement('div'); card.className = 'labs-card';
    const h = document.createElement('h3'); h.className = 'labs-exp-title'; h.textContent = 'Free Practice & Quick Gate Tester';
    const sub = document.createElement('p'); sub.className = 'labs-exp-subtitle';
    sub.textContent = 'Insert or hot-swap any of the 22 TTL ICs into any ZIF slot (wires preserved!), auto-wire Gate 1 to Sw 1..4 → LED 1, or auto-measure its truth table.';
    card.appendChild(h); card.appendChild(sub);

    const formRow = document.createElement('div'); formRow.className = 'labs-form-row'; formRow.style.marginTop = '9px';
    const icSel = document.createElement('select'); icSel.className = 'labs-select';
    Object.keys(global.IC_DATABASE).forEach(function (id) {
      const ic = global.IC_DATABASE[id];
      const opt = document.createElement('option');
      opt.value = id; opt.textContent = id + ' — ' + ic.shortName + ' (' + ic.pinsCount + 'P)';
      if (id === practiceIcId) opt.selected = true;
      icSel.appendChild(opt);
    });
    icSel.addEventListener('change', function () { practiceIcId = icSel.value; });

    const slotSel = document.createElement('select'); slotSel.className = 'labs-select';
    for (let s = 1; s <= 4; s++) {
      const opt = document.createElement('option');
      opt.value = String(s); opt.textContent = 'SLOT ' + s;
      if (s === practiceSlot) opt.selected = true;
      slotSel.appendChild(opt);
    }
    slotSel.addEventListener('change', function () { practiceSlot = Number(slotSel.value); });
    formRow.appendChild(icSel); formRow.appendChild(slotSel);
    card.appendChild(formRow);

    const act1 = document.createElement('div'); act1.className = 'labs-actions-row';
    const btnSeat = document.createElement('button'); btnSeat.type = 'button'; btnSeat.className = 'labs-btn labs-btn-primary';
    btnSeat.textContent = 'Insert & Power';
    btnSeat.addEventListener('click', function () { insertAndAutoPowerPractice(practiceIcId, practiceSlot); });

    const btnWire = document.createElement('button'); btnWire.type = 'button'; btnWire.className = 'labs-btn labs-btn-amber';
    btnWire.textContent = 'Quick-Wire Gate 1';
    btnWire.addEventListener('click', function () { quickWireGate1(practiceIcId, practiceSlot); });
    act1.appendChild(btnSeat); act1.appendChild(btnWire);
    card.appendChild(act1);

    const act2 = document.createElement('div'); act2.className = 'labs-actions-row'; act2.style.marginTop = '7px';
    const btnTest = document.createElement('button'); btnTest.type = 'button'; btnTest.className = 'labs-btn labs-btn-success';
    btnTest.textContent = 'Auto-Test Gate (LED 1)';
    btnTest.addEventListener('click', function () { runQuickGateAutoTest(practiceSlot); });

    const btnPinout = document.createElement('button'); btnPinout.type = 'button'; btnPinout.className = 'labs-btn';
    btnPinout.textContent = 'Inspect Pinout';
    btnPinout.addEventListener('click', function () { openPinoutModal(practiceIcId, state.slots[practiceSlot] === practiceIcId ? practiceSlot : null); });
    act2.appendChild(btnTest); act2.appendChild(btnPinout);
    card.appendChild(act2);
    scroll.appendChild(card);

    // One-Click Hot-Swap Compatible 14-Pin Quad Gates Strip
    const hsCard = document.createElement('div'); hsCard.className = 'labs-card';
    const hsTitle = document.createElement('div'); hsTitle.className = 'labs-card-title';
    hsTitle.innerHTML = '<span>One-Click Wire-Preserving Hot-Swap (SLOT ' + practiceSlot + ')</span>';
    hsCard.appendChild(hsTitle);
    const strip = document.createElement('div'); strip.className = 'labs-hotswap-strip';
    ['7400', '7408', '7432', '7486', '74266', '7402', '7404', '7410', '7411', '7427', '7420', '7421'].forEach(function (gid) {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'labs-btn labs-btn-sm' + (state.slots[practiceSlot] === gid ? ' labs-btn-primary' : '');
      b.textContent = gid + ' ' + global.IC_DATABASE[gid].shortName.replace('Quad ', '').replace('Hex ', '');
      b.addEventListener('click', function () {
        practiceIcId = gid;
        global.CircuitEngine.insertIC(practiceSlot, gid);
        toast('Hot-swapped SLOT ' + practiceSlot + ' → ' + gid + ' (all wires kept)', 'ok');
        renderSidebar();
      });
      strip.appendChild(b);
    });
    hsCard.appendChild(strip);
    scroll.appendChild(hsCard);

    if (practiceTestReport) {
      const repCard = document.createElement('div'); repCard.className = 'labs-card';
      const sum = document.createElement('div');
      sum.className = 'labs-verify-summary ' + (!practiceTestReport.hasExpected || practiceTestReport.passed === practiceTestReport.total ? 'all-pass' : 'has-fail');
      sum.innerHTML = '<span>Measured Gate Truth Table (' + practiceTestReport.icId + ')</span><span>' +
        (practiceTestReport.hasExpected ? (practiceTestReport.passed + '/' + practiceTestReport.total + ' PASS') : (practiceTestReport.total + ' rows')) + '</span>';
      repCard.appendChild(sum);

      const tblWrap = document.createElement('div'); tblWrap.className = 'labs-table-wrap';
      const tbl = document.createElement('table'); tbl.className = 'labs-table';
      const thead = document.createElement('thead'); const htr = document.createElement('tr');
      for (let i = 1; i <= practiceTestReport.numInputs; i++) {
        const th = document.createElement('th'); th.textContent = 'in-' + i; htr.appendChild(th);
      }
      if (practiceTestReport.hasExpected) { const thE = document.createElement('th'); thE.textContent = 'Exp'; htr.appendChild(thE); }
      const thA = document.createElement('th'); thA.textContent = 'out-1'; htr.appendChild(thA);
      thead.appendChild(htr); tbl.appendChild(thead);

      const tbody = document.createElement('tbody');
      practiceTestReport.rows.forEach(function (r) {
        const tr = document.createElement('tr');
        tr.className = practiceTestReport.hasExpected ? (r.passed ? 'row-pass' : 'row-fail') : '';
        r.inputs.forEach(function (v) { const td = document.createElement('td'); td.textContent = String(v); tr.appendChild(td); });
        if (practiceTestReport.hasExpected) { const tdE = document.createElement('td'); tdE.textContent = r.expected; tr.appendChild(tdE); }
        const tdA = document.createElement('td'); tdA.textContent = r.actual; tr.appendChild(tdA);
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody); tblWrap.appendChild(tbl); repCard.appendChild(tblWrap);
      scroll.appendChild(repCard);
    }

    renderSelfTestCard(scroll);
  }

  function renderSidebar() {
    const mount = getSidebarMount();
    if (!mount) return;
    const exp = getActiveExp();

    mount.innerHTML = '';
    const shell = document.createElement('div'); shell.className = 'labs-shell';

    // Top Tabs: Lab Manual (12) | Free Practice
    const tabs = document.createElement('div'); tabs.className = 'labs-tabs';
    const tabLabs = document.createElement('button'); tabLabs.type = 'button';
    tabLabs.className = 'labs-tab-btn' + (activeTab === 'labs' ? ' active' : '');
    tabLabs.textContent = 'Lab Manual (12)';
    tabLabs.addEventListener('click', function () { activeTab = 'labs'; renderSidebar(); });

    const tabPractice = document.createElement('button'); tabPractice.type = 'button';
    tabPractice.className = 'labs-tab-btn' + (activeTab === 'practice' ? ' active' : '');
    tabPractice.textContent = 'Free Practice / Tester';
    tabPractice.addEventListener('click', function () { activeTab = 'practice'; renderSidebar(); });
    tabs.appendChild(tabLabs); tabs.appendChild(tabPractice);
    shell.appendChild(tabs);

    if (activeTab === 'labs') {
      const header = document.createElement('div'); header.className = 'labs-header';
      const kicker = document.createElement('div'); kicker.className = 'labs-kicker';
      kicker.textContent = 'DDCO Lab Manual (12 Slot-Agnostic Experiments)';
      header.appendChild(kicker);

      const select = document.createElement('select'); select.id = 'labs-exp-select'; select.className = 'labs-select';
      EXPERIMENTS.forEach(function (item) {
        const opt = document.createElement('option'); opt.value = item.id; opt.textContent = item.title;
        if (item.id === exp.id) opt.selected = true;
        select.appendChild(opt);
      });
      select.addEventListener('change', function () {
        activeExpId = select.value;
        verificationResult = null;
        initGuidedForExp(getActiveExp());
        if (global.TrainerUI && global.TrainerUI.highlightSockets) global.TrainerUI.highlightSockets([]);
        renderSidebar();
      });
      header.appendChild(select);
      shell.appendChild(header);
    }

    const scroll = document.createElement('div'); scroll.className = 'labs-scroll';

    if (activeTab === 'practice') {
      renderFreePracticeTab(scroll);
    } else {
      // Experiment Info + Required IC Pills
      const infoCard = document.createElement('div'); infoCard.className = 'labs-card';
      const hTitle = document.createElement('h3'); hTitle.className = 'labs-exp-title'; hTitle.textContent = exp.title;
      const pSub = document.createElement('p'); pSub.className = 'labs-exp-subtitle'; pSub.textContent = exp.subtitle;
      infoCard.appendChild(hTitle); infoCard.appendChild(pSub);

      const icTitle = document.createElement('div'); icTitle.className = 'labs-card-title'; icTitle.style.marginTop = '9px';
      icTitle.textContent = 'Required ICs (Click for SVG Pinout)';
      infoCard.appendChild(icTitle);

      const pillsWrap = document.createElement('div'); pillsWrap.className = 'labs-ic-pills';
      exp.ics.forEach(function (icSpec) {
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'labs-ic-pill';
        btn.innerHTML = '<span>' + icSpec.id + '</span><span class="labs-ic-pill-slot">Ref S' + icSpec.slot + ' · ' + icSpec.role + '</span>';
        btn.addEventListener('click', function () {
          const liveSlot = findSlotByIc(global.CircuitEngine.getState(), icSpec.id);
          openPinoutModal(icSpec.id, liveSlot || icSpec.slot);
        });
        pillsWrap.appendChild(btn);
      });
      infoCard.appendChild(pillsWrap);
      scroll.appendChild(infoCard);

      // Verify & Load Reference Buttons
      const actionsRow = document.createElement('div'); actionsRow.className = 'labs-actions-row';
      const btnVerify = document.createElement('button'); btnVerify.type = 'button'; btnVerify.id = 'labs-btn-verify';
      btnVerify.className = 'labs-btn ' + (exp.type === 'combinational' ? 'labs-btn-success' : 'labs-btn-primary');
      btnVerify.textContent = exp.type === 'combinational' ? 'Verify Circuit' : 'Restart Guided Check';
      btnVerify.addEventListener('click', function () {
        if (exp.type === 'combinational') { runCombinationalVerification(exp); }
        else {
          initGuidedForExp(exp);
          if (!global.CircuitEngine.getState().powerOn) global.CircuitEngine.setPower(true);
          evaluateGuidedProgress(global.CircuitEngine.getState());
          renderSidebar();
        }
      });

      const btnRef = document.createElement('button'); btnRef.type = 'button'; btnRef.id = 'labs-btn-reference';
      btnRef.className = 'labs-btn labs-btn-amber'; btnRef.textContent = 'Load Reference Solution';
      btnRef.addEventListener('click', function () { loadReferenceSolution(exp); });
      actionsRow.appendChild(btnVerify); actionsRow.appendChild(btnRef);
      scroll.appendChild(actionsRow);

      // Self-test card if recently run
      renderSelfTestCard(scroll);

      // Verification Report (Combinational)
      if (exp.type === 'combinational' && verificationResult && verificationResult.expId === exp.id) {
        const resCard = document.createElement('div'); resCard.className = 'labs-card';
        const sum = document.createElement('div');
        sum.className = 'labs-verify-summary ' + (verificationResult.passed === verificationResult.total ? 'all-pass' : 'has-fail');
        sum.innerHTML = '<span>Verification Report</span><span>' + verificationResult.passed + ' / ' + verificationResult.total + ' PASSED</span>';
        resCard.appendChild(sum);

        const tblWrap = document.createElement('div'); tblWrap.className = 'labs-table-wrap';
        const tbl = document.createElement('table'); tbl.className = 'labs-table';
        const thead = document.createElement('thead'); const htr = document.createElement('tr');
        exp.inputCols.forEach(function (ic) { const th = document.createElement('th'); th.textContent = ic.label; htr.appendChild(th); });
        exp.outputCols.forEach(function (oc) { const th = document.createElement('th'); th.textContent = oc.label + ' (E/A)'; htr.appendChild(th); });
        const thSt = document.createElement('th'); thSt.textContent = 'Res'; htr.appendChild(thSt);
        thead.appendChild(htr); tbl.appendChild(thead);

        const tbody = document.createElement('tbody');
        verificationResult.rows.forEach(function (row) {
          const tr = document.createElement('tr'); tr.className = row.passed ? 'row-pass' : 'row-fail';
          row.inputs.forEach(function (v) { const td = document.createElement('td'); td.textContent = String(v); tr.appendChild(td); });
          row.expected.forEach(function (ev, idx) {
            const td = document.createElement('td'); const av = row.actual[idx];
            td.textContent = ev + '/' + av;
            if (ev !== av) { td.style.color = '#fca5a5'; td.style.fontWeight = 'bold'; }
            tr.appendChild(td);
          });
          const tdRes = document.createElement('td');
          tdRes.innerHTML = row.passed ? '<span class="labs-badge-pass">PASS</span>' : '<span class="labs-badge-fail">FAIL</span>';
          tr.appendChild(tdRes);
          tbody.appendChild(tr);
        });
        tbl.appendChild(tbody); tblWrap.appendChild(tbl); resCard.appendChild(tblWrap);
        scroll.appendChild(resCard);
      }

      // Guided Sequential Verification (Exp 9, 10, 12)
      if (exp.type === 'sequential' && exp.guidedSteps) {
        if (!guidedProgress || guidedProgress.expId !== exp.id) initGuidedForExp(exp);
        const seqCard = document.createElement('div'); seqCard.className = 'labs-card';
        const sTitle = document.createElement('div'); sTitle.className = 'labs-card-title';
        sTitle.innerHTML = '<span>Guided Clock Verification</span><span>' + (guidedProgress.completed ? 'ALL PASSED' : ('Step ' + (guidedProgress.stepIdx + 1) + '/' + exp.guidedSteps.length)) + '</span>';
        seqCard.appendChild(sTitle);
        if (guidedProgress.completed) {
          const doneB = document.createElement('div'); doneB.className = 'labs-verify-summary all-pass';
          doneB.innerHTML = '<span>Sequential Verification</span><span>' + exp.guidedSteps.length + ' / ' + exp.guidedSteps.length + ' PASSED</span>';
          seqCard.appendChild(doneB);
        }
        exp.guidedSteps.forEach(function (step, idx) {
          const isDone = guidedProgress.completed || idx < guidedProgress.stepIdx;
          const isActive = !guidedProgress.completed && idx === guidedProgress.stepIdx;
          const box = document.createElement('div'); box.className = 'labs-seq-step' + (isDone ? ' done' : (isActive ? ' active' : ''));
          const head = document.createElement('div'); head.className = 'labs-seq-step-head';
          head.innerHTML = '<span>' + step.title + '</span><span>' + (isDone ? '✓ PASS' : (isActive ? 'ACTIVE' : 'PENDING')) + '</span>';
          box.appendChild(head);
          const bodyTxt = document.createElement('div'); bodyTxt.textContent = step.instruction; box.appendChild(bodyTxt);
          if (isActive) {
            const row = document.createElement('div'); row.style.marginTop = '6px'; row.style.display = 'flex'; row.style.gap = '6px';
            const checkBtn = document.createElement('button'); checkBtn.type = 'button'; checkBtn.className = 'labs-btn labs-btn-sm labs-btn-primary'; checkBtn.textContent = 'Check Now';
            checkBtn.addEventListener('click', function () {
              if (!evaluateGuidedProgress(global.CircuitEngine.getState())) toast(step.failHint, 'warn');
              renderSidebar();
            });
            row.appendChild(checkBtn);
            if (step.requiresPulse) {
              const pBtn = document.createElement('button'); pBtn.type = 'button'; pBtn.className = 'labs-btn labs-btn-sm labs-btn-amber'; pBtn.textContent = 'Trigger Mono Pulse';
              pBtn.addEventListener('click', function () {
                global.CircuitEngine.setMonoPulse(true);
                setTimeout(function () { global.CircuitEngine.setMonoPulse(false); }, 120);
              });
              row.appendChild(pBtn);
            }
            box.appendChild(row);
          }
          seqCard.appendChild(box);
        });
        scroll.appendChild(seqCard);
      }

      // Equations & Warnings
      const eqCard = document.createElement('div'); eqCard.className = 'labs-card';
      const eqTitle = document.createElement('div'); eqTitle.className = 'labs-card-title'; eqTitle.textContent = 'Boolean Equations & Logic Summary';
      eqCard.appendChild(eqTitle);
      const eqPre = document.createElement('div'); eqPre.className = 'labs-equations'; eqPre.textContent = exp.equations;
      eqCard.appendChild(eqPre);
      if (exp.warningNote) {
        const warn = document.createElement('div'); warn.className = 'labs-warning-note'; warn.textContent = exp.warningNote;
        eqCard.appendChild(warn);
      }
      scroll.appendChild(eqCard);

      // Wiring Checklist with Locate Pins
      const wireCard = document.createElement('div'); wireCard.className = 'labs-card';
      if (!checklistChecked[exp.id]) checklistChecked[exp.id] = {};
      const wTitle = document.createElement('div'); wTitle.className = 'labs-card-title';
      function updateWTitle() {
        const cnt = Object.keys(checklistChecked[exp.id]).filter(function (k) { return checklistChecked[exp.id][k]; }).length;
        wTitle.innerHTML = '<span>Pin-by-Pin Wiring Checklist</span><span>' + cnt + ' / ' + exp.wires.length + '</span>';
      }
      updateWTitle();
      wireCard.appendChild(wTitle);

      const ul = document.createElement('ul'); ul.className = 'labs-checklist';
      exp.wires.forEach(function (w, idx) {
        const li = document.createElement('li');
        const isChk = Boolean(checklistChecked[exp.id][idx]);
        li.className = 'labs-step-item' + (isChk ? ' checked' : '');
        const lbl = document.createElement('label'); lbl.className = 'labs-step-label';
        const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = isChk;
        cb.addEventListener('change', function () { checklistChecked[exp.id][idx] = cb.checked; li.classList.toggle('checked', cb.checked); updateWTitle(); });
        const txt = document.createElement('span'); txt.className = 'labs-step-text'; txt.textContent = w.desc;
        lbl.appendChild(cb); lbl.appendChild(txt);

        const locBtn = document.createElement('button'); locBtn.type = 'button'; locBtn.className = 'labs-locate-btn'; locBtn.textContent = 'Locate Pins';
        locBtn.addEventListener('click', function () {
          if (global.TrainerUI && global.TrainerUI.highlightSockets) global.TrainerUI.highlightSockets([w.from, w.to], 3500);
          toast('Highlighting ' + w.from + ' ↔ ' + w.to, 'ok');
        });
        li.appendChild(lbl); li.appendChild(locBtn); ul.appendChild(li);
      });
      wireCard.appendChild(ul);
      scroll.appendChild(wireCard);

      // Expected Truth Table
      const ttCard = document.createElement('div'); ttCard.className = 'labs-card';
      const ttTitle = document.createElement('div'); ttTitle.className = 'labs-card-title'; ttTitle.textContent = 'Expected Truth Table';
      ttCard.appendChild(ttTitle);
      const ttWrap = document.createElement('div'); ttWrap.className = 'labs-table-wrap';
      const ttTbl = document.createElement('table'); ttTbl.className = 'labs-table';
      const ttHead = document.createElement('thead'); const ttHtr = document.createElement('tr');
      exp.inputCols.forEach(function (ic) { const th = document.createElement('th'); th.textContent = ic.label; ttHtr.appendChild(th); });
      exp.outputCols.forEach(function (oc) { const th = document.createElement('th'); th.textContent = oc.label; ttHtr.appendChild(th); });
      ttHead.appendChild(ttHtr); ttTbl.appendChild(ttHead);
      const ttBody = document.createElement('tbody');
      exp.testVectors.forEach(function (vec) {
        const tr = document.createElement('tr');
        vec.inputs.forEach(function (v) { const td = document.createElement('td'); td.textContent = String(v); tr.appendChild(td); });
        vec.expected.forEach(function (v) { const td = document.createElement('td'); td.textContent = String(v); tr.appendChild(td); });
        ttBody.appendChild(tr);
      });
      ttTbl.appendChild(ttBody); ttWrap.appendChild(ttTbl); ttCard.appendChild(ttWrap);
      scroll.appendChild(ttCard);
    }

    shell.appendChild(scroll);

    // Footer: Run 22-IC Self-Test + Save/Load JSON + Quick Save/Restore
    const footer = document.createElement('div'); footer.className = 'labs-footer';

    const btnSelfTest = document.createElement('button');
    btnSelfTest.type = 'button'; btnSelfTest.id = 'labs-btn-selftest';
    btnSelfTest.className = 'labs-btn labs-btn-sm labs-btn-purple labs-btn-full';
    btnSelfTest.textContent = 'Run 22-IC Self-Test Diagnostics';
    btnSelfTest.addEventListener('click', runSelfTestDiagnostics);
    footer.appendChild(btnSelfTest);

    const fGrid = document.createElement('div'); fGrid.className = 'labs-footer-grid';
    [
      { label: 'Save JSON', fn: downloadCircuitJSON },
      { label: 'Load JSON', fn: uploadCircuitJSON },
      { label: 'Quick Save', fn: quickSaveLocal },
      { label: 'Restore', fn: quickRestoreLocal }
    ].forEach(function (item) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'labs-btn labs-btn-sm';
      b.textContent = item.label; b.addEventListener('click', item.fn);
      fGrid.appendChild(b);
    });
    footer.appendChild(fGrid);
    shell.appendChild(footer);
    mount.appendChild(shell);
  }

  /* =========================================================================
   * 10. INITIALIZATION & EXPORTS
   * ========================================================================= */

  function init() {
    if (!global.CircuitEngine || !global.IC_DATABASE) {
      if (typeof console !== 'undefined' && console.error) console.error('engine.js must be loaded before labs.js');
      return;
    }
    EXPERIMENTS = buildExperiments();
    injectScopedStyles();
    initGuidedForExp(getActiveExp());

    if (global.TrainerUI && typeof global.TrainerUI.onPinoutRequest === 'function') {
      global.TrainerUI.onPinoutRequest(function (icId, slot) { openPinoutModal(icId, slot); });
    }
    bindProbeHudListeners();
    global.CircuitEngine.subscribe(function (state) {
      if (evaluateGuidedProgress(state)) renderSidebar();
    });
    renderSidebar();
  }

  global.LabManual = {
    get EXPERIMENTS() { return EXPERIMENTS; },
    selectExperiment: function (expId) { activeExpId = expId; verificationResult = null; initGuidedForExp(getActiveExp()); renderSidebar(); },
    setTab: function (tab) { activeTab = tab === 'practice' ? 'practice' : 'labs'; renderSidebar(); },
    verifyActiveCircuit: function () { runCombinationalVerification(getActiveExp()); return verificationResult; },
    loadReferenceSolution: function (expId) {
      const target = expId ? EXPERIMENTS.find(function (e) { return e.id === expId; }) : getActiveExp();
      loadReferenceSolution(target);
    },
    runSelfTest: function () { runSelfTestDiagnostics(); return selfTestReport; },
    quickWireGate1: quickWireGate1,
    runQuickGateAutoTest: function (slot) { runQuickGateAutoTest(slot || practiceSlot); return practiceTestReport; },
    openPinoutModal: openPinoutModal,
    closePinoutModal: closePinoutModal
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
