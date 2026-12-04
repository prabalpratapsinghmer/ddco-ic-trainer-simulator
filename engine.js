/**
 * DDCO Digital IC Trainer Kit Simulator — Module 1: 22-IC Database & 4-State Simulation Engine
 * Pure Vanilla JavaScript (Zero external dependencies, file:// compatible)
 *
 * Exposes:
 *   - window.IC_DATABASE (22 TTL 74-series ICs)
 *   - window.CircuitEngine (Union-Find Netlist, 40-Pass Combinational Relaxation, 8-Pass Ripple Clocks & Self-Test)
 */
(function (global) {
  'use strict';

  /* =========================================================================
   * 4-STATE DIGITAL LOGIC PRIMITIVES ('0', '1', 'Z', 'X')
   * ========================================================================= */

  function normLogic(val) {
    if (val === '1' || val === 1 || val === true) return '1';
    if (val === '0' || val === 0 || val === false) return '0';
    if (val === 'X') return 'X';
    return 'Z';
  }

  function logicNot(a) {
    const x = normLogic(a);
    if (x === '0') return '1';
    if (x === '1') return '0';
    return x;
  }

  function logicAnd() {
    let hasX = false;
    let hasZ = false;
    for (let i = 0; i < arguments.length; i++) {
      const v = normLogic(arguments[i]);
      if (v === '0') return '0';
      if (v === 'X') hasX = true;
      else if (v === 'Z') hasZ = true;
    }
    return hasX ? 'X' : (hasZ ? 'Z' : '1');
  }

  function logicNand() { return logicNot(logicAnd.apply(null, arguments)); }

  function logicOr() {
    let hasX = false;
    let hasZ = false;
    for (let i = 0; i < arguments.length; i++) {
      const v = normLogic(arguments[i]);
      if (v === '1') return '1';
      if (v === 'X') hasX = true;
      else if (v === 'Z') hasZ = true;
    }
    return hasX ? 'X' : (hasZ ? 'Z' : '0');
  }

  function logicNor() { return logicNot(logicOr.apply(null, arguments)); }

  function logicXor(a, b) {
    const x = normLogic(a);
    const y = normLogic(b);
    if (x === 'X' || y === 'X') return 'X';
    if (x === 'Z' || y === 'Z') return 'Z';
    return x === y ? '0' : '1';
  }

  function logicXnor(a, b) { return logicNot(logicXor(a, b)); }

  function fullAdderBit(a, b, cin) {
    return {
      sum: logicXor(logicXor(a, b), cin),
      cout: logicOr(logicAnd(a, b), logicAnd(a, cin), logicAnd(b, cin))
    };
  }

  function evaluateMuxActiveLowEnable(enableN, selectBits, dataInputs) {
    const enN = normLogic(enableN);
    if (enN === '1') return '0';
    const numBits = selectBits.length;
    const normSel = selectBits.map(normLogic);
    const candidates = [];
    const selHasX = normSel.indexOf('X') !== -1;
    const total = 1 << numBits;
    for (let idx = 0; idx < total; idx++) {
      let matches = true;
      for (let b = 0; b < numBits; b++) {
        const bitVal = ((idx >> (numBits - 1 - b)) & 1) ? '1' : '0';
        const s = normSel[b];
        if ((s === '0' || s === '1') && s !== bitVal) { matches = false; break; }
      }
      if (matches) candidates.push(normLogic(dataInputs[idx]));
    }
    let selResult;
    if (candidates.length === 1) {
      selResult = candidates[0];
    } else if (candidates.every(function (v) { return v === '0'; })) {
      selResult = '0';
    } else if (candidates.every(function (v) { return v === '1'; })) {
      selResult = '1';
    } else if (selHasX || candidates.indexOf('X') !== -1) {
      selResult = 'X';
    } else {
      selResult = 'Z';
    }
    if (enN === '0') return selResult;
    if (selResult === '0') return '0';
    return (enN === 'X' || selResult === 'X') ? 'X' : 'Z';
  }

  function evaluatePositiveEdgeDFF(clrNRaw, dRaw, clkRaw, preNRaw, prevBitRaw, prevClk) {
    const clrN = normLogic(clrNRaw);
    const preN = normLogic(preNRaw);
    const d = normLogic(dRaw);
    const clk = normLogic(clkRaw);
    const prevBit = prevBitRaw ? normLogic(prevBitRaw) : '0';

    if (preN === 'X' || clrN === 'X') return { bit: 'X', q: 'X', qBar: 'X', clk: clk };
    if (preN === '0' && clrN === '0') return { bit: '0', q: '1', qBar: '1', clk: clk };
    if (preN === '0' && clrN === '1') return { bit: '1', q: '1', qBar: '0', clk: clk };
    if (preN === '1' && clrN === '0') return { bit: '0', q: '0', qBar: '1', clk: clk };
    if (preN === 'Z' || clrN === 'Z') {
      if (preN === '0') return { bit: '1', q: '1', qBar: 'Z', clk: clk };
      if (clrN === '0') return { bit: '0', q: 'Z', qBar: '1', clk: clk };
      return { bit: prevBit, q: 'Z', qBar: 'Z', clk: clk };
    }
    let nextBit = prevBit;
    if (clk === 'X') nextBit = (d === prevBit && (d === '0' || d === '1')) ? d : 'X';
    else if (prevClk === '0' && clk === '1') nextBit = d;
    return { bit: nextBit, q: nextBit, qBar: logicNot(nextBit), clk: clk };
  }

  function evaluateNegativeEdgeJKFF(clkRaw, preNRaw, clrNRaw, jRaw, kRaw, prevBitRaw, prevClk) {
    const clrN = normLogic(clrNRaw);
    const preN = normLogic(preNRaw);
    const j = normLogic(jRaw);
    const k = normLogic(kRaw);
    const clk = normLogic(clkRaw);
    const prevBit = prevBitRaw ? normLogic(prevBitRaw) : '0';

    if (preN === 'X' || clrN === 'X') return { bit: 'X', q: 'X', qBar: 'X', clk: clk };
    if (preN === '0' && clrN === '0') return { bit: '0', q: '1', qBar: '1', clk: clk };
    if (preN === '0' && clrN === '1') return { bit: '1', q: '1', qBar: '0', clk: clk };
    if (preN === '1' && clrN === '0') return { bit: '0', q: '0', qBar: '1', clk: clk };
    if (preN === 'Z' || clrN === 'Z') {
      if (preN === '0') return { bit: '1', q: '1', qBar: 'Z', clk: clk };
      if (clrN === '0') return { bit: '0', q: 'Z', qBar: '1', clk: clk };
      return { bit: prevBit, q: 'Z', qBar: 'Z', clk: clk };
    }
    let nextBit = prevBit;
    if (clk === 'X') {
      nextBit = (j === '0' && k === '0') ? prevBit : 'X';
    } else if (prevClk === '1' && clk === '0') {
      if (j === '0' && k === '0') nextBit = prevBit;
      else if (j === '0' && k === '1') nextBit = '0';
      else if (j === '1' && k === '0') nextBit = '1';
      else if (j === '1' && k === '1') nextBit = logicNot(prevBit);
      else if (j === '0' && prevBit === '0' && k !== 'X') nextBit = '0';
      else if (k === '0' && prevBit === '1' && j !== 'X') nextBit = '1';
      else if (j === 'X' || k === 'X') nextBit = 'X';
      else nextBit = 'Z';
    }
    return { bit: nextBit, q: nextBit, qBar: logicNot(nextBit), clk: clk };
  }

  /* =========================================================================
   * 1. COMPLETE TTL 74-SERIES IC DATABASE (ALL 22 ICs)
   * ========================================================================= */

  const QUAD_STD_LABELS = {
    1: '1A', 2: '1B', 3: '1Y', 4: '2A', 5: '2B', 6: '2Y', 7: 'GND',
    8: '3Y', 9: '3A', 10: '3B', 11: '4Y', 12: '4A', 13: '4B', 14: 'VCC'
  };
  const TRIPLE3_LABELS = {
    1: '1A', 2: '1B', 3: '2A', 4: '2B', 5: '2C', 6: '2Y', 7: 'GND',
    8: '3Y', 9: '3A', 10: '3B', 11: '3C', 12: '1Y', 13: '1C', 14: 'VCC'
  };
  const DUAL4_LABELS = {
    1: '1A', 2: '1B', 3: 'NC', 4: '1C', 5: '1D', 6: '1Y', 7: 'GND',
    8: '2Y', 9: '2A', 10: '2B', 11: 'NC', 12: '2C', 13: '2D', 14: 'VCC'
  };

  function makeQuadGateEval(fn) {
    return function (inputs) {
      return {
        3: fn(inputs[1], inputs[2]),
        6: fn(inputs[4], inputs[5]),
        8: fn(inputs[9], inputs[10]),
        11: fn(inputs[12], inputs[13])
      };
    };
  }

  function makeTriple3GateEval(fn) {
    return function (inputs) {
      return {
        12: fn(inputs[1], inputs[2], inputs[13]),
        6: fn(inputs[3], inputs[4], inputs[5]),
        8: fn(inputs[9], inputs[10], inputs[11])
      };
    };
  }

  function makeDual4GateEval(fn) {
    return function (inputs) {
      return {
        6: fn(inputs[1], inputs[2], inputs[4], inputs[5]),
        8: fn(inputs[9], inputs[10], inputs[12], inputs[13])
      };
    };
  }

  const IC_DATABASE = {
    '7400': {
      id: '7400', name: 'Quad 2-Input NAND Gate', shortName: 'Quad NAND',
      category: 'Logic Gates', isSequential: false, pinsCount: 14, vccPin: 14, gndPin: 7,
      pinLabels: Object.assign({}, QUAD_STD_LABELS),
      inputPins: [1, 2, 4, 5, 9, 10, 12, 13], outputPins: [3, 6, 8, 11],
      description: 'Four independent 2-input NAND gates in a 14-pin DIP package.',
      truthSummary: 'Y = (A · B)\' — LOW (0) only when both A and B are HIGH (1).',
      createInitialState: function () { return {}; },
      evaluate: makeQuadGateEval(logicNand)
    },

    '7402': {
      id: '7402', name: 'Quad 2-Input NOR Gate', shortName: 'Quad NOR',
      category: 'Logic Gates', isSequential: false, pinsCount: 14, vccPin: 14, gndPin: 7,
      pinLabels: {
        1: '1Y', 2: '1A', 3: '1B', 4: '2Y', 5: '2A', 6: '2B', 7: 'GND',
        8: '3A', 9: '3B', 10: '3Y', 11: '4A', 12: '4B', 13: '4Y', 14: 'VCC'
      },
      inputPins: [2, 3, 5, 6, 8, 9, 11, 12], outputPins: [1, 4, 10, 13],
      description: 'Four independent 2-input NOR gates with reversed gate pin ordering (outputs on 1, 4, 10, 13).',
      truthSummary: 'Y = (A + B)\' — HIGH (1) only when both A and B are LOW (0).',
      createInitialState: function () { return {}; },
      evaluate: function (inputs) {
        return {
          1: logicNor(inputs[2], inputs[3]),
          4: logicNor(inputs[5], inputs[6]),
          10: logicNor(inputs[8], inputs[9]),
          13: logicNor(inputs[11], inputs[12])
        };
      }
    },

    '7404': {
      id: '7404', name: 'Hex Inverter (NOT Gate)', shortName: 'Hex NOT',
      category: 'Logic Gates', isSequential: false, pinsCount: 14, vccPin: 14, gndPin: 7,
      pinLabels: {
        1: '1A', 2: '1Y', 3: '2A', 4: '2Y', 5: '3A', 6: '3Y', 7: 'GND',
        8: '4Y', 9: '4A', 10: '5Y', 11: '5A', 12: '6Y', 13: '6A', 14: 'VCC'
      },
      inputPins: [1, 3, 5, 9, 11, 13], outputPins: [2, 4, 6, 8, 10, 12],
      description: 'Six independent logical inverters (NOT gates) in a 14-pin DIP package.',
      truthSummary: 'Y = A\' — Logical complement of input (0 → 1, 1 → 0).',
      createInitialState: function () { return {}; },
      evaluate: function (inputs) {
        return {
          2: logicNot(inputs[1]), 4: logicNot(inputs[3]), 6: logicNot(inputs[5]),
          8: logicNot(inputs[9]), 10: logicNot(inputs[11]), 12: logicNot(inputs[13])
        };
      }
    },

    '7408': {
      id: '7408', name: 'Quad 2-Input AND Gate', shortName: 'Quad AND',
      category: 'Logic Gates', isSequential: false, pinsCount: 14, vccPin: 14, gndPin: 7,
      pinLabels: Object.assign({}, QUAD_STD_LABELS),
      inputPins: [1, 2, 4, 5, 9, 10, 12, 13], outputPins: [3, 6, 8, 11],
      description: 'Four independent 2-input AND gates in a 14-pin DIP package.',
      truthSummary: 'Y = A · B — HIGH (1) only when both A and B are HIGH (1).',
      createInitialState: function () { return {}; },
      evaluate: makeQuadGateEval(logicAnd)
    },

    '7410': {
      id: '7410', name: 'Triple 3-Input NAND Gate', shortName: '3-In NAND',
      category: 'Logic Gates', isSequential: false, pinsCount: 14, vccPin: 14, gndPin: 7,
      pinLabels: Object.assign({}, TRIPLE3_LABELS),
      inputPins: [1, 2, 3, 4, 5, 9, 10, 11, 13], outputPins: [6, 8, 12],
      description: 'Three independent 3-input NAND gates in a 14-pin DIP package.',
      truthSummary: 'Y = (A · B · C)\' — LOW (0) only when all three inputs are HIGH (1).',
      createInitialState: function () { return {}; },
      evaluate: makeTriple3GateEval(logicNand)
    },

    '7411': {
      id: '7411', name: 'Triple 3-Input AND Gate', shortName: '3-In AND',
      category: 'Logic Gates', isSequential: false, pinsCount: 14, vccPin: 14, gndPin: 7,
      pinLabels: Object.assign({}, TRIPLE3_LABELS),
      inputPins: [1, 2, 3, 4, 5, 9, 10, 11, 13], outputPins: [6, 8, 12],
      description: 'Three independent 3-input AND gates in a 14-pin DIP package.',
      truthSummary: 'Y = A · B · C — HIGH (1) only when all three inputs are HIGH (1).',
      createInitialState: function () { return {}; },
      evaluate: makeTriple3GateEval(logicAnd)
    },

    '7420': {
      id: '7420', name: 'Dual 4-Input NAND Gate', shortName: '4-In NAND',
      category: 'Logic Gates', isSequential: false, pinsCount: 14, vccPin: 14, gndPin: 7,
      pinLabels: Object.assign({}, DUAL4_LABELS),
      inputPins: [1, 2, 4, 5, 9, 10, 12, 13], outputPins: [6, 8],
      description: 'Two independent 4-input NAND gates in a 14-pin DIP package (pins 3 and 11 are NC).',
      truthSummary: 'Y = (A · B · C · D)\' — LOW (0) only when all four inputs are HIGH (1).',
      createInitialState: function () { return {}; },
      evaluate: makeDual4GateEval(logicNand)
    },

    '7421': {
      id: '7421', name: 'Dual 4-Input AND Gate', shortName: '4-In AND',
      category: 'Logic Gates', isSequential: false, pinsCount: 14, vccPin: 14, gndPin: 7,
      pinLabels: Object.assign({}, DUAL4_LABELS),
      inputPins: [1, 2, 4, 5, 9, 10, 12, 13], outputPins: [6, 8],
      description: 'Two independent 4-input AND gates in a 14-pin DIP package (pins 3 and 11 are NC).',
      truthSummary: 'Y = A · B · C · D — HIGH (1) only when all four inputs are HIGH (1).',
      createInitialState: function () { return {}; },
      evaluate: makeDual4GateEval(logicAnd)
    },

    '7427': {
      id: '7427', name: 'Triple 3-Input NOR Gate', shortName: '3-In NOR',
      category: 'Logic Gates', isSequential: false, pinsCount: 14, vccPin: 14, gndPin: 7,
      pinLabels: Object.assign({}, TRIPLE3_LABELS),
      inputPins: [1, 2, 3, 4, 5, 9, 10, 11, 13], outputPins: [6, 8, 12],
      description: 'Three independent 3-input NOR gates in a 14-pin DIP package.',
      truthSummary: 'Y = (A + B + C)\' — HIGH (1) only when all three inputs are LOW (0).',
      createInitialState: function () { return {}; },
      evaluate: makeTriple3GateEval(logicNor)
    },

    '7432': {
      id: '7432', name: 'Quad 2-Input OR Gate', shortName: 'Quad OR',
      category: 'Logic Gates', isSequential: false, pinsCount: 14, vccPin: 14, gndPin: 7,
      pinLabels: Object.assign({}, QUAD_STD_LABELS),
      inputPins: [1, 2, 4, 5, 9, 10, 12, 13], outputPins: [3, 6, 8, 11],
      description: 'Four independent 2-input OR gates in a 14-pin DIP package.',
      truthSummary: 'Y = A + B — HIGH (1) when at least one input is HIGH (1).',
      createInitialState: function () { return {}; },
      evaluate: makeQuadGateEval(logicOr)
    },

    '7486': {
      id: '7486', name: 'Quad 2-Input XOR Gate', shortName: 'Quad XOR',
      category: 'Logic Gates', isSequential: false, pinsCount: 14, vccPin: 14, gndPin: 7,
      pinLabels: Object.assign({}, QUAD_STD_LABELS),
      inputPins: [1, 2, 4, 5, 9, 10, 12, 13], outputPins: [3, 6, 8, 11],
      description: 'Four independent 2-input Exclusive-OR (XOR) gates in a 14-pin DIP package.',
      truthSummary: 'Y = A ⊕ B — HIGH (1) when inputs differ (01 or 10).',
      createInitialState: function () { return {}; },
      evaluate: makeQuadGateEval(logicXor)
    },

    '74266': {
      id: '74266', name: 'Quad 2-Input XNOR Gate', shortName: 'Quad XNOR',
      category: 'Logic Gates', isSequential: false, pinsCount: 14, vccPin: 14, gndPin: 7,
      pinLabels: {
        1: '1A', 2: '1B', 3: '1Y', 4: '2Y', 5: '2A', 6: '2B', 7: 'GND',
        8: '3A', 9: '3B', 10: '3Y', 11: '4Y', 12: '4A', 13: '4B', 14: 'VCC'
      },
      inputPins: [1, 2, 5, 6, 8, 9, 12, 13], outputPins: [3, 4, 10, 11],
      description: 'Four independent 2-input Exclusive-NOR (XNOR) equivalence gates. Note non-standard pinout: 2Y=Pin 4, 3Y=Pin 10.',
      truthSummary: 'Y = (A ⊕ B)\' — HIGH (1) when inputs are equal (00 or 11); LOW (0) when different.',
      createInitialState: function () { return {}; },
      evaluate: function (inputs) {
        return {
          3: logicXnor(inputs[1], inputs[2]),
          4: logicXnor(inputs[5], inputs[6]),
          10: logicXnor(inputs[8], inputs[9]),
          11: logicXnor(inputs[12], inputs[13])
        };
      }
    },

    '7483': {
      id: '7483', name: '4-Bit Binary Full Adder with Fast Carry', shortName: '4-Bit Adder',
      category: 'Arithmetic', isSequential: false, pinsCount: 16, vccPin: 5, gndPin: 12,
      pinLabels: {
        1: 'A4', 2: 'S3', 3: 'A3', 4: 'B3', 5: 'VCC', 6: 'S2', 7: 'B2', 8: 'A2',
        9: 'S1', 10: 'A1', 11: 'B1', 12: 'GND', 13: 'C0', 14: 'C4', 15: 'S4', 16: 'B4'
      },
      inputPins: [1, 3, 4, 7, 8, 10, 11, 13, 16], outputPins: [2, 6, 9, 14, 15],
      description: 'High-speed 4-bit binary full adder with internal carry lookahead. Center power: VCC=5, GND=12.',
      truthSummary: '{C4, S4, S3, S2, S1} = A4A3A2A1 + B4B3B2B1 + C0.',
      createInitialState: function () { return {}; },
      evaluate: function (inputs) {
        const s1 = fullAdderBit(inputs[10], inputs[11], inputs[13]);
        const s2 = fullAdderBit(inputs[8], inputs[7], s1.cout);
        const s3 = fullAdderBit(inputs[3], inputs[4], s2.cout);
        const s4 = fullAdderBit(inputs[1], inputs[16], s3.cout);
        return { 9: s1.sum, 6: s2.sum, 2: s3.sum, 15: s4.sum, 14: s4.cout };
      }
    },

    '7485': {
      id: '7485', name: '4-Bit Magnitude Comparator', shortName: '4-Bit Comp',
      category: 'Arithmetic', isSequential: false, pinsCount: 16, vccPin: 16, gndPin: 8,
      pinLabels: {
        1: 'B3', 2: 'I_A<B', 3: 'I_A=B', 4: 'I_A>B', 5: 'O_A>B', 6: 'O_A=B', 7: 'O_A<B', 8: 'GND',
        9: 'B0', 10: 'A0', 11: 'B1', 12: 'A1', 13: 'A2', 14: 'B2', 15: 'A3', 16: 'VCC'
      },
      inputPins: [1, 2, 3, 4, 9, 10, 11, 12, 13, 14, 15], outputPins: [5, 6, 7],
      description: 'Compares two 4-bit unsigned binary words A3..A0 and B3..B0 with cascading inputs (I_A<B, I_A=B, I_A>B).',
      truthSummary: 'A>B → O_A>B=1; A<B → O_A<B=1; A=B → determined by cascade inputs (tie I_A=B=1, I_A>B=0, I_A<B=0 for single chip).',
      createInitialState: function () { return {}; },
      evaluate: function (inputs) {
        const pairs = [
          [normLogic(inputs[15]), normLogic(inputs[1])],  // A3, B3 (MSB)
          [normLogic(inputs[13]), normLogic(inputs[14])], // A2, B2
          [normLogic(inputs[12]), normLogic(inputs[11])], // A1, B1
          [normLogic(inputs[10]), normLogic(inputs[9])]   // A0, B0 (LSB)
        ];
        for (let i = 0; i < 4; i++) {
          const a = pairs[i][0];
          const b = pairs[i][1];
          if (a === '1' && b === '0') return { 5: '1', 6: '0', 7: '0' };
          if (a === '0' && b === '1') return { 5: '0', 6: '0', 7: '1' };
          if (a === 'X' || b === 'X') return { 5: 'X', 6: 'X', 7: 'X' };
          if (a === 'Z' || b === 'Z') return { 5: 'Z', 6: 'Z', 7: 'Z' };
        }
        const iLt = normLogic(inputs[2]);
        const iEq = normLogic(inputs[3]);
        const iGt = normLogic(inputs[4]);
        if (iEq === '1') return { 5: '0', 6: '1', 7: '0' };
        if (iEq === 'X') return { 5: 'X', 6: 'X', 7: 'X' };
        if (iEq === 'Z') return { 5: 'Z', 6: 'Z', 7: 'Z' };
        // iEq === '0'
        if (iGt === '1' && iLt === '0') return { 5: '1', 6: '0', 7: '0' };
        if (iGt === '0' && iLt === '1') return { 5: '0', 6: '0', 7: '1' };
        if (iGt === '0' && iLt === '0') return { 5: '1', 6: '0', 7: '1' };
        if (iGt === '1' && iLt === '1') return { 5: '0', 6: '0', 7: '0' };
        if (iGt === 'X' || iLt === 'X') return { 5: 'X', 6: '0', 7: 'X' };
        return { 5: 'Z', 6: '0', 7: 'Z' };
      }
    },

    '74138': {
      id: '74138', name: '3-to-8 Line Decoder / Demultiplexer', shortName: '3:8 Decoder',
      category: 'Decoders', isSequential: false, pinsCount: 16, vccPin: 16, gndPin: 8,
      pinLabels: {
        1: 'A', 2: 'B', 3: 'C', 4: "G2A'", 5: "G2B'", 6: 'G1', 7: "Y7'", 8: 'GND',
        9: "Y6'", 10: "Y5'", 11: "Y4'", 12: "Y3'", 13: "Y2'", 14: "Y1'", 15: "Y0'", 16: 'VCC'
      },
      inputPins: [1, 2, 3, 4, 5, 6], outputPins: [7, 9, 10, 11, 12, 13, 14, 15],
      description: '3-to-8 decoder with three enables (G1 active-high; G2A\', G2B\' active-low) and active-low outputs.',
      truthSummary: 'Enabled when G1=1, G2A\'=0, G2B\'=0: Y[CBA]\' = 0, others = 1. Disabled: all Y0\'..Y7\' = 1.',
      createInitialState: function () { return {}; },
      evaluate: function (inputs) {
        const a = normLogic(inputs[1]), b = normLogic(inputs[2]), c = normLogic(inputs[3]);
        const aB = logicNot(a), bB = logicNot(b), cB = logicNot(c);
        const en = logicAnd(inputs[6], logicNot(inputs[4]), logicNot(inputs[5]));
        return {
          15: logicNand(en, cB, bB, aB), 14: logicNand(en, cB, bB, a),
          13: logicNand(en, cB, b, aB),  12: logicNand(en, cB, b, a),
          11: logicNand(en, c, bB, aB),  10: logicNand(en, c, bB, a),
          9:  logicNand(en, c, b, aB),   7:  logicNand(en, c, b, a)
        };
      }
    },

    '74139': {
      id: '74139', name: 'Dual 2-to-4 Line Decoder / Demultiplexer', shortName: 'Dual 2:4 Dec',
      category: 'Decoders', isSequential: false, pinsCount: 16, vccPin: 16, gndPin: 8,
      pinLabels: {
        1: "1G'", 2: '1A', 3: '1B', 4: "1Y0'", 5: "1Y1'", 6: "1Y2'", 7: "1Y3'", 8: 'GND',
        9: "2Y3'", 10: "2Y2'", 11: "2Y1'", 12: "2Y0'", 13: '2B', 14: '2A', 15: "2G'", 16: 'VCC'
      },
      inputPins: [1, 2, 3, 13, 14, 15], outputPins: [4, 5, 6, 7, 9, 10, 11, 12],
      description: 'Dual independent 2-to-4 line decoders with active-low enable (G\') and active-low outputs.',
      truthSummary: 'When G\'=0: Y[BA]\' = 0, others = 1. When G\'=1: all Y0\'..Y3\' = 1.',
      createInitialState: function () { return {}; },
      evaluate: function (inputs) {
        const en1 = logicNot(inputs[1]), a1 = normLogic(inputs[2]), b1 = normLogic(inputs[3]);
        const en2 = logicNot(inputs[15]), a2 = normLogic(inputs[14]), b2 = normLogic(inputs[13]);
        return {
          4: logicNand(en1, logicNot(b1), logicNot(a1)), 5: logicNand(en1, logicNot(b1), a1),
          6: logicNand(en1, b1, logicNot(a1)),           7: logicNand(en1, b1, a1),
          12: logicNand(en2, logicNot(b2), logicNot(a2)), 11: logicNand(en2, logicNot(b2), a2),
          10: logicNand(en2, b2, logicNot(a2)),           9: logicNand(en2, b2, a2)
        };
      }
    },

    '74151': {
      id: '74151', name: '8-to-1 Data Selector / Multiplexer', shortName: '8:1 MUX',
      category: 'Multiplexers', isSequential: false, pinsCount: 16, vccPin: 16, gndPin: 8,
      pinLabels: {
        1: 'D3', 2: 'D2', 3: 'D1', 4: 'D0', 5: 'Y', 6: "Y'", 7: "E'", 8: 'GND',
        9: 'S2', 10: 'S1', 11: 'S0', 12: 'D7', 13: 'D6', 14: 'D5', 15: 'D4', 16: 'VCC'
      },
      inputPins: [1, 2, 3, 4, 7, 9, 10, 11, 12, 13, 14, 15], outputPins: [5, 6],
      description: '8-to-1 data selector/multiplexer with active-low strobe (E\') and complementary Y / Y\' outputs.',
      truthSummary: 'When E\'=0: Y = D[S2S1S0], Y\' = Y\'. When E\'=1: Y = 0, Y\' = 1.',
      createInitialState: function () { return {}; },
      evaluate: function (inputs) {
        const y = evaluateMuxActiveLowEnable(
          inputs[7], [inputs[9], inputs[10], inputs[11]],
          [inputs[4], inputs[3], inputs[2], inputs[1], inputs[15], inputs[14], inputs[13], inputs[12]]
        );
        return { 5: y, 6: logicNot(y) };
      }
    },

    '74153': {
      id: '74153', name: 'Dual 4-to-1 Data Selector / Multiplexer', shortName: 'Dual 4:1 MUX',
      category: 'Multiplexers', isSequential: false, pinsCount: 16, vccPin: 16, gndPin: 8,
      pinLabels: {
        1: "1G'", 2: 'S1', 3: '1C3', 4: '1C2', 5: '1C1', 6: '1C0', 7: '1Y', 8: 'GND',
        9: '2Y', 10: '2C0', 11: '2C1', 12: '2C2', 13: '2C3', 14: 'S0', 15: "2G'", 16: 'VCC'
      },
      inputPins: [1, 2, 3, 4, 5, 6, 10, 11, 12, 13, 14, 15], outputPins: [7, 9],
      description: 'Dual 4-to-1 multiplexers with shared select lines (S1, S0) and separate active-low strobes.',
      truthSummary: 'For each MUX: when G\'=0, Y = C[S1S0]; when G\'=1, Y = 0.',
      createInitialState: function () { return {}; },
      evaluate: function (inputs) {
        const sel = [inputs[2], inputs[14]];
        return {
          7: evaluateMuxActiveLowEnable(inputs[1], sel, [inputs[6], inputs[5], inputs[4], inputs[3]]),
          9: evaluateMuxActiveLowEnable(inputs[15], sel, [inputs[10], inputs[11], inputs[12], inputs[13]])
        };
      }
    },

    '7474': {
      id: '7474', name: 'Dual Positive-Edge-Triggered D Flip-Flop', shortName: 'Dual D-FF',
      category: 'Flip-Flops', isSequential: true, pinsCount: 14, vccPin: 14, gndPin: 7,
      pinLabels: {
        1: "1CLR'", 2: '1D', 3: '1CLK', 4: "1PRE'", 5: '1Q', 6: "1Q'", 7: 'GND',
        8: "2Q'", 9: '2Q', 10: "2PRE'", 11: '2CLK', 12: '2D', 13: "2CLR'", 14: 'VCC'
      },
      inputPins: [1, 2, 3, 4, 10, 11, 12, 13], outputPins: [5, 6, 8, 9],
      description: 'Dual positive-edge-triggered D flip-flops with asynchronous active-low preset (PRE\') and clear (CLR\').',
      truthSummary: 'PRE\'=0,CLR\'=1→Q=1; PRE\'=1,CLR\'=0→Q=0; PRE\'=0,CLR\'=0→Q=1,Q\'=1; PRE\'=1,CLR\'=1 & CLK ↑→Q=D.',
      createInitialState: function () {
        return { bit1: '0', q1: '0', q1Bar: '1', clk1: null, bit2: '0', q2: '0', q2Bar: '1', clk2: null };
      },
      evaluate: function (inputs, state, prevState) {
        const prev = prevState || state;
        const ff1 = evaluatePositiveEdgeDFF(inputs[1], inputs[2], inputs[3], inputs[4], prev.bit1, prev.clk1);
        const ff2 = evaluatePositiveEdgeDFF(inputs[13], inputs[12], inputs[11], inputs[10], prev.bit2, prev.clk2);
        state.bit1 = ff1.bit; state.q1 = ff1.q; state.q1Bar = ff1.qBar; state.clk1 = ff1.clk;
        state.bit2 = ff2.bit; state.q2 = ff2.q; state.q2Bar = ff2.qBar; state.clk2 = ff2.clk;
        return { 5: ff1.q, 6: ff1.qBar, 9: ff2.q, 8: ff2.qBar };
      }
    },

    '7476': {
      id: '7476', name: 'Dual Negative-Edge JK Flip-Flop', shortName: 'Dual JK-FF',
      category: 'Flip-Flops', isSequential: true, pinsCount: 16, vccPin: 5, gndPin: 13,
      pinLabels: {
        1: '1CLK', 2: "1PRE'", 3: "1CLR'", 4: '1J', 5: 'VCC', 6: '2CLK', 7: "2PRE'", 8: "2CLR'",
        9: '2J', 10: "2Q'", 11: '2Q', 12: '2K', 13: 'GND', 14: "1Q'", 15: '1Q', 16: '1K'
      },
      inputPins: [1, 2, 3, 4, 6, 7, 8, 9, 12, 16], outputPins: [10, 11, 14, 15],
      description: 'Dual negative-edge JK flip-flops with async active-low PRE\'/CLR\'. Center power: VCC=5, GND=13.',
      truthSummary: 'Async PRE\'/CLR\' active-low. On CLK ↓ (1→0): JK=00 Hold, 01 Reset, 10 Set, 11 Toggle.',
      createInitialState: function () {
        return { bit1: '0', q1: '0', q1Bar: '1', clk1: null, bit2: '0', q2: '0', q2Bar: '1', clk2: null };
      },
      evaluate: function (inputs, state, prevState) {
        const prev = prevState || state;
        const ff1 = evaluateNegativeEdgeJKFF(inputs[1], inputs[2], inputs[3], inputs[4], inputs[16], prev.bit1, prev.clk1);
        const ff2 = evaluateNegativeEdgeJKFF(inputs[6], inputs[7], inputs[8], inputs[9], inputs[12], prev.bit2, prev.clk2);
        state.bit1 = ff1.bit; state.q1 = ff1.q; state.q1Bar = ff1.qBar; state.clk1 = ff1.clk;
        state.bit2 = ff2.bit; state.q2 = ff2.q; state.q2Bar = ff2.qBar; state.clk2 = ff2.clk;
        return { 15: ff1.q, 14: ff1.qBar, 11: ff2.q, 10: ff2.qBar };
      }
    },

    '7490': {
      id: '7490', name: 'Decade Ripple Counter (Mod-2 & Mod-5)', shortName: 'Decade Cntr',
      category: 'Counters', isSequential: true, pinsCount: 14, vccPin: 5, gndPin: 10,
      pinLabels: {
        1: 'CKB', 2: 'R0(1)', 3: 'R0(2)', 4: 'NC', 5: 'VCC', 6: 'R9(1)', 7: 'R9(2)',
        8: 'QC', 9: 'QB', 10: 'GND', 11: 'QD', 12: 'QA', 13: 'NC', 14: 'CKA'
      },
      inputPins: [1, 2, 3, 6, 7, 14], outputPins: [8, 9, 11, 12],
      description: '4-bit BCD decade ripple counter (divide-by-2 CKA→QA and divide-by-5 CKB→QB,QC,QD). Center power: VCC=5, GND=10.',
      truthSummary: 'R9(1)&R9(2)=1 → 9 (1001); R0(1)&R0(2)=1 → 0 (0000); else CKA ↓ toggles QA, CKB ↓ steps QB..QD mod-5. Wire QA(12)→CKB(1) for BCD 0–9.',
      createInitialState: function () {
        return { qa: '0', mod5: 0, cka: null, ckb: null };
      },
      evaluate: function (inputs, state, prevState) {
        const prev = prevState || state;
        const ckb = normLogic(inputs[1]);
        const cka = normLogic(inputs[14]);
        const reset0 = logicAnd(inputs[2], inputs[3]);
        const set9 = logicAnd(inputs[6], inputs[7]);

        let qa = prev.qa || '0';
        let mod5 = typeof prev.mod5 === 'number' ? prev.mod5 : 0;

        if (set9 === '1') {
          qa = '1';
          mod5 = 4; // QD=1, QC=0, QB=0, QA=1 (9)
          state.qa = qa; state.mod5 = mod5; state.cka = cka; state.ckb = ckb;
          return { 12: '1', 9: '0', 8: '0', 11: '1' };
        }
        if (set9 === 'X' || reset0 === 'X') {
          state.qa = qa; state.mod5 = mod5; state.cka = cka; state.ckb = ckb;
          return { 12: 'X', 9: 'X', 8: 'X', 11: 'X' };
        }
        if (reset0 === '1' && set9 === '0') {
          qa = '0';
          mod5 = 0; // QD=0, QC=0, QB=0, QA=0 (0)
          state.qa = qa; state.mod5 = mod5; state.cka = cka; state.ckb = ckb;
          return { 12: '0', 9: '0', 8: '0', 11: '0' };
        }
        if (set9 === 'Z' || reset0 === 'Z') {
          state.qa = qa; state.mod5 = mod5; state.cka = cka; state.ckb = ckb;
          return { 12: 'Z', 9: 'Z', 8: 'Z', 11: 'Z' };
        }

        // Normal counting (set9 === '0' && reset0 === '0')
        let outQa = qa;
        if (cka === 'X') {
          outQa = 'X';
        } else if (prev.cka === '1' && cka === '0') {
          qa = qa === '1' ? '0' : '1';
          outQa = qa;
        }

        let mod5Corrupt = false;
        if (ckb === 'X') {
          mod5Corrupt = true;
        } else if (prev.ckb === '1' && ckb === '0') {
          mod5 = (mod5 + 1) % 5;
        }

        state.qa = qa; state.mod5 = mod5; state.cka = cka; state.ckb = ckb;

        if (mod5Corrupt) {
          return { 12: outQa, 9: 'X', 8: 'X', 11: 'X' };
        }
        return {
          12: outQa,
          9: (mod5 & 1) ? '1' : '0',
          8: (mod5 & 2) ? '1' : '0',
          11: (mod5 & 4) ? '1' : '0'
        };
      }
    },

    '7495': {
      id: '7495', name: '4-Bit Universal Shift Register', shortName: '4-Bit Shift Reg',
      category: 'Registers', isSequential: true, pinsCount: 14, vccPin: 14, gndPin: 7,
      pinLabels: {
        1: 'DS', 2: 'P0', 3: 'P1', 4: 'P2', 5: 'P3', 6: 'M', 7: 'GND',
        8: 'CP2', 9: 'CP1', 10: 'Q3', 11: 'Q2', 12: 'Q1', 13: 'Q0', 14: 'VCC'
      },
      inputPins: [1, 2, 3, 4, 5, 6, 8, 9], outputPins: [10, 11, 12, 13],
      description: '4-bit parallel-access shift register with serial right-shift (M=0, CP1 ↓) and parallel load (M=1, CP2 ↓).',
      truthSummary: 'M=0 & CP1 ↓: Shift Right (Q0←DS..Q3←Q2). M=1 & CP2 ↓: Parallel Load (Q0..Q3 ← P0..P3).',
      createInitialState: function () {
        return { q0: '0', q1: '0', q2: '0', q3: '0', cp1: null, cp2: null };
      },
      evaluate: function (inputs, state, prevState) {
        const prev = prevState || state;
        const ds = normLogic(inputs[1]);
        const p0 = normLogic(inputs[2]), p1 = normLogic(inputs[3]);
        const p2 = normLogic(inputs[4]), p3 = normLogic(inputs[5]);
        const m = normLogic(inputs[6]);
        const cp2 = normLogic(inputs[8]), cp1 = normLogic(inputs[9]);

        let q0 = prev.q0 || '0', q1 = prev.q1 || '0', q2 = prev.q2 || '0', q3 = prev.q3 || '0';
        const cp1Fall = prev.cp1 === '1' && cp1 === '0';
        const cp2Fall = prev.cp2 === '1' && cp2 === '0';

        if (m === '0') {
          if (cp1 === 'X') { q0 = q1 = q2 = q3 = 'X'; }
          else if (cp1Fall) { q3 = q2; q2 = q1; q1 = q0; q0 = ds; }
        } else if (m === '1') {
          if (cp2 === 'X') { q0 = q1 = q2 = q3 = 'X'; }
          else if (cp2Fall) { q0 = p0; q1 = p1; q2 = p2; q3 = p3; }
        } else if (m === 'X') {
          if (cp1Fall || cp2Fall || cp1 === 'X' || cp2 === 'X') { q0 = q1 = q2 = q3 = 'X'; }
        } else if (m === 'Z') {
          if (cp1Fall || cp2Fall) { q0 = q1 = q2 = q3 = 'Z'; }
        }

        state.q0 = q0; state.q1 = q1; state.q2 = q2; state.q3 = q3;
        state.cp1 = cp1; state.cp2 = cp2;
        return { 10: q3, 11: q2, 12: q1, 13: q0 };
      }
    }
  };

  /* =========================================================================
   * 2. CANONICAL SOCKET REGISTRY (513 SOCKETS) & ZIF MAPPING HELPERS
   * ========================================================================= */

  function icPinToZifPin(pinsCount, icPin) {
    const count = Number(pinsCount), pin = Number(icPin);
    if (!Number.isInteger(pin)) return null;
    if (count === 16) return (pin >= 1 && pin <= 16) ? pin : null;
    if (count === 14) {
      if (pin >= 1 && pin <= 7) return pin;
      if (pin >= 8 && pin <= 14) return pin + 2;
    }
    return null;
  }

  function zifPinToIcPin(pinsCount, zifPin) {
    const count = Number(pinsCount), zPin = Number(zifPin);
    if (!Number.isInteger(zPin) || zPin < 1 || zPin > 16) return null;
    if (count === 16) return zPin;
    if (count === 14) {
      if (zPin >= 1 && zPin <= 7) return zPin;
      if (zPin === 8 || zPin === 9) return null;
      return zPin - 2;
    }
    return null;
  }

  const SOCKET_META = Object.create(null);
  const CANONICAL_SOCKETS = [];
  const INTERNAL_BREADBOARD_GROUPS = [];

  function registerSocket(id, meta) {
    SOCKET_META[id] = meta;
    CANONICAL_SOCKETS.push(id);
  }

  for (let i = 1; i <= 10; i++) {
    registerSocket('out-' + i, { socketId: 'out-' + i, label: 'Output LED ' + i, group: 'output', index: i, slot: null, zifPin: null });
  }
  const BCD_WEIGHTS = { A: 1, B: 2, C: 4, D: 8 };
  ['A', 'B', 'C', 'D'].forEach(function (bit) {
    registerSocket('bcd1-' + bit, { socketId: 'bcd1-' + bit, label: 'BCD Digit 1 Input ' + bit + ' (' + BCD_WEIGHTS[bit] + ')', group: 'bcd1', slot: null, zifPin: null });
  });
  ['A', 'B', 'C', 'D'].forEach(function (bit) {
    registerSocket('bcd2-' + bit, { socketId: 'bcd2-' + bit, label: 'BCD Digit 2 Input ' + bit + ' (' + BCD_WEIGHTS[bit] + ')', group: 'bcd2', slot: null, zifPin: null });
  });
  for (let s = 1; s <= 4; s++) {
    for (let p = 1; p <= 16; p++) {
      registerSocket('zif-' + s + '-p' + p, { socketId: 'zif-' + s + '-p' + p, label: 'ZIF ' + s + ' Pin ' + p, group: 'zif-pin', slot: s, zifPin: p });
    }
    registerSocket('zif-' + s + '-vcc', { socketId: 'zif-' + s + '-vcc', label: 'ZIF ' + s + ' +5V (VCC)', group: 'zif-power', rail: '5V', slot: s, zifPin: null });
    registerSocket('zif-' + s + '-gnd', { socketId: 'zif-' + s + '-gnd', label: 'ZIF ' + s + ' GND', group: 'zif-power', rail: 'GND', slot: s, zifPin: null });
  }
  for (let i = 1; i <= 10; i++) {
    registerSocket('in-' + i, { socketId: 'in-' + i, label: 'Logic Switch ' + i, group: 'input', index: i, slot: null, zifPin: null });
  }
  registerSocket('mono-hi', { socketId: 'mono-hi', label: 'Mono Pulse HIGH (Active High)', group: 'mono', slot: null, zifPin: null });
  registerSocket('mono-lo', { socketId: 'mono-lo', label: 'Mono Pulse LOW (Active Low)', group: 'mono', slot: null, zifPin: null });

  const CLOCK_CHANNELS = ['clk-1hz', 'clk-10hz', 'clk-100hz', 'clk-1khz', 'clk-10khz'];
  const CLOCK_LABELS = { 'clk-1hz': 'TTL Clock 1 Hz', 'clk-10hz': 'TTL Clock 10 Hz', 'clk-100hz': 'TTL Clock 100 Hz', 'clk-1khz': 'TTL Clock 1 kHz', 'clk-10khz': 'TTL Clock 10 kHz' };
  CLOCK_CHANNELS.forEach(function (ch) {
    registerSocket(ch, { socketId: ch, label: CLOCK_LABELS[ch], group: 'clock', slot: null, zifPin: null });
  });
  registerSocket('clk-gnd', { socketId: 'clk-gnd', label: 'TTL Clock GND', group: 'clock-gnd', rail: 'GND', slot: null, zifPin: null });

  registerSocket('pwr-gnd-1', { socketId: 'pwr-gnd-1', label: 'DC Power GND (1)', group: 'power', rail: 'GND', slot: null, zifPin: null });
  registerSocket('pwr-5v',    { socketId: 'pwr-5v',    label: 'DC Power +5V',     group: 'power', rail: '5V',  slot: null, zifPin: null });
  registerSocket('pwr-neg5v', { socketId: 'pwr-neg5v', label: 'DC Power -5V',     group: 'power', rail: '-5V', slot: null, zifPin: null });
  registerSocket('pwr-gnd-2', { socketId: 'pwr-gnd-2', label: 'DC Power GND (2)', group: 'power', rail: 'GND', slot: null, zifPin: null });
  registerSocket('pwr-12v',   { socketId: 'pwr-12v',   label: 'DC Power +12V',    group: 'power', rail: '12V', slot: null, zifPin: null });

  [
    { prefix: 'bb-top-pos-', labelPrefix: 'Breadboard Top + Rail ' },
    { prefix: 'bb-top-neg-', labelPrefix: 'Breadboard Top - Rail ' },
    { prefix: 'bb-bot-pos-', labelPrefix: 'Breadboard Bottom + Rail ' },
    { prefix: 'bb-bot-neg-', labelPrefix: 'Breadboard Bottom - Rail ' }
  ].forEach(function (railInfo) {
    const group = [];
    for (let col = 1; col <= 25; col++) {
      const id = railInfo.prefix + col;
      registerSocket(id, { socketId: id, label: railInfo.labelPrefix + col, group: 'breadboard-rail', slot: null, zifPin: null });
      group.push(id);
    }
    INTERNAL_BREADBOARD_GROUPS.push(group);
  });

  const TOP_ROWS = ['a', 'b', 'c', 'd', 'e'];
  const BOT_ROWS = ['f', 'g', 'h', 'i', 'j'];
  for (let c = 1; c <= 30; c++) {
    const topStrip = [];
    TOP_ROWS.forEach(function (r) {
      const id = 'bb-' + r + '-' + c;
      registerSocket(id, { socketId: id, label: 'Breadboard ' + r.toUpperCase() + c, group: 'breadboard-strip', slot: null, zifPin: null });
      topStrip.push(id);
    });
    INTERNAL_BREADBOARD_GROUPS.push(topStrip);

    const botStrip = [];
    BOT_ROWS.forEach(function (r) {
      const id = 'bb-' + r + '-' + c;
      registerSocket(id, { socketId: id, label: 'Breadboard ' + r.toUpperCase() + c, group: 'breadboard-strip', slot: null, zifPin: null });
      botStrip.push(id);
    });
    INTERNAL_BREADBOARD_GROUPS.push(botStrip);
  }

  const VCC_5V_SOCKETS = new Set(['zif-1-vcc', 'zif-2-vcc', 'zif-3-vcc', 'zif-4-vcc', 'pwr-5v']);
  const GND_SOCKETS = new Set(['zif-1-gnd', 'zif-2-gnd', 'zif-3-gnd', 'zif-4-gnd', 'pwr-gnd-1', 'pwr-gnd-2', 'clk-gnd']);
  const DEFAULT_WIRE_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#f97316', '#06b6d4', '#ec4899'];

  /* =========================================================================
   * 3. UNION-FIND EQUIPOTENTIAL NETLIST BUILDER
   * ========================================================================= */

  function createUnionFind(elements) {
    const parent = Object.create(null);
    const rank = Object.create(null);
    for (let i = 0; i < elements.length; i++) {
      parent[elements[i]] = elements[i];
      rank[elements[i]] = 0;
    }
    function find(x) {
      let root = x;
      while (parent[root] !== root) root = parent[root];
      let curr = x;
      while (curr !== root) { const next = parent[curr]; parent[curr] = root; curr = next; }
      return root;
    }
    function union(a, b) {
      const ra = find(a), rb = find(b);
      if (ra === rb) return;
      if (rank[ra] < rank[rb]) parent[ra] = rb;
      else if (rank[ra] > rank[rb]) parent[rb] = ra;
      else { parent[rb] = ra; rank[ra]++; }
    }
    return { find: find, union: union };
  }

  /* =========================================================================
   * 4. HARDENED 4-STATE CIRCUIT ENGINE (40-PASS RELAXATION + 8-PASS RIPPLE)
   * ========================================================================= */

  const MAX_COMB_PASSES = 40;
  const MAX_RIPPLE_PASSES = 8;

  let powerOn = false;
  let strictMode = true;
  let switches = createInitialSwitches();
  let monoPressed = false;
  let clocks = createInitialClocks();
  let slots = { 1: null, 2: null, 3: null, 4: null };
  let wires = [];
  let wireSeq = 0;
  let silentMode = false;

  let slotSeqState = { 1: null, 2: null, 3: null, 4: null };
  let slotCommittedOutputs = { 1: {}, 2: {}, 3: {}, 4: {} };

  let nodeStates = Object.create(null);
  let netIds = Object.create(null);
  let shortCircuits = [];
  let icPowerStatus = { 1: false, 2: false, 3: false, 4: false };
  let outputs = Object.create(null);
  let bcdDigits = { 1: '', 2: '' };

  const subscribers = new Set();

  function createInitialSwitches() {
    const sw = {};
    for (let i = 1; i <= 10; i++) sw[i] = 0;
    return sw;
  }

  function createInitialClocks() {
    return { 'clk-1hz': 0, 'clk-10hz': 0, 'clk-100hz': 0, 'clk-1khz': 0, 'clk-10khz': 0 };
  }

  function shallowCloneObj(obj) {
    const out = {};
    if (!obj) return out;
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i++) out[keys[i]] = obj[keys[i]];
    return out;
  }

  function resetAllICInternalStates() {
    for (let s = 1; s <= 4; s++) {
      const icId = slots[s];
      slotSeqState[s] = (icId && IC_DATABASE[icId]) ? IC_DATABASE[icId].createInitialState() : null;
      slotCommittedOutputs[s] = {};
    }
  }

  function buildNetlist() {
    const uf = createUnionFind(CANONICAL_SOCKETS);
    for (let g = 0; g < INTERNAL_BREADBOARD_GROUPS.length; g++) {
      const grp = INTERNAL_BREADBOARD_GROUPS[g];
      for (let i = 1; i < grp.length; i++) uf.union(grp[0], grp[i]);
    }
    for (let w = 0; w < wires.length; w++) {
      const wire = wires[w];
      if (SOCKET_META[wire.from] && SOCKET_META[wire.to]) uf.union(wire.from, wire.to);
    }

    const rootToNetId = Object.create(null);
    const nets = Object.create(null);
    const socketToNetId = Object.create(null);
    let netCounter = 0;

    for (let i = 0; i < CANONICAL_SOCKETS.length; i++) {
      const sock = CANONICAL_SOCKETS[i];
      const root = uf.find(sock);
      let nId = rootToNetId[root];
      if (!nId) {
        netCounter++;
        nId = 'net-' + netCounter;
        rootToNetId[root] = nId;
        nets[nId] = { netId: nId, sockets: [], wireIds: [], hasVcc5V: false, hasGnd: false, fixedDrivers: [] };
      }
      socketToNetId[sock] = nId;
      const netObj = nets[nId];
      netObj.sockets.push(sock);
      if (VCC_5V_SOCKETS.has(sock)) netObj.hasVcc5V = true;
      if (GND_SOCKETS.has(sock)) netObj.hasGnd = true;
    }

    for (let w = 0; w < wires.length; w++) {
      const nId = socketToNetId[wires[w].from];
      if (nId && nets[nId]) nets[nId].wireIds.push(wires[w].id);
    }

    return { nets: nets, netKeys: Object.keys(nets), socketToNetId: socketToNetId };
  }

  function populateFixedDrivers(nets, socketToNetId) {
    const fixedSupplySockets = [
      { id: 'pwr-5v', val: '1', rail: '5V' }, { id: 'pwr-12v', val: '1', rail: '12V' },
      { id: 'pwr-gnd-1', val: '0', rail: 'GND' }, { id: 'pwr-gnd-2', val: '0', rail: 'GND' },
      { id: 'pwr-neg5v', val: '0', rail: '-5V' }, { id: 'clk-gnd', val: '0', rail: 'GND' }
    ];
    for (let s = 1; s <= 4; s++) {
      fixedSupplySockets.push({ id: 'zif-' + s + '-vcc', val: '1', rail: '5V' });
      fixedSupplySockets.push({ id: 'zif-' + s + '-gnd', val: '0', rail: 'GND' });
    }
    for (let i = 0; i < fixedSupplySockets.length; i++) {
      const sup = fixedSupplySockets[i];
      nets[socketToNetId[sup.id]].fixedDrivers.push({ source: sup.id, val: sup.val, rail: sup.rail, slot: null });
    }
    for (let i = 1; i <= 10; i++) {
      const sock = 'in-' + i;
      nets[socketToNetId[sock]].fixedDrivers.push({ source: sock, val: switches[i] ? '1' : '0', rail: null, slot: null });
    }
    nets[socketToNetId['mono-hi']].fixedDrivers.push({ source: 'mono-hi', val: monoPressed ? '1' : '0', rail: null, slot: null });
    nets[socketToNetId['mono-lo']].fixedDrivers.push({ source: 'mono-lo', val: monoPressed ? '0' : '1', rail: null, slot: null });
    for (let i = 0; i < CLOCK_CHANNELS.length; i++) {
      const ch = CLOCK_CHANNELS[i];
      nets[socketToNetId[ch]].fixedDrivers.push({ source: ch, val: clocks[ch] ? '1' : '0', rail: null, slot: null });
    }
  }

  function resolveDriversList(drivers) {
    let count0 = 0, count1 = 0, countX = 0;
    let distinctRails = null, railMismatch = false;
    for (let i = 0; i < drivers.length; i++) {
      const d = drivers[i];
      if (d.val === '0') count0++;
      else if (d.val === '1') count1++;
      else if (d.val === 'X') countX++;
      if (d.rail) {
        if (distinctRails === null) distinctRails = d.rail;
        else if (distinctRails !== d.rail) railMismatch = true;
      }
    }
    if ((count0 > 0 && count1 > 0) || railMismatch) return { state: 'X', isShort: true };
    if (countX > 0) return { state: 'X', isShort: drivers.length > 1 };
    if (count1 > 0) return { state: '1', isShort: false };
    if (count0 > 0) return { state: '0', isShort: false };
    return { state: 'Z', isShort: false };
  }

  function resolveAllNets(netlist, activeSlotOutputs, excludeSlot) {
    const nets = netlist.nets;
    const netKeys = netlist.netKeys;
    const socketToNetId = netlist.socketToNetId;
    const icDriversByNet = Object.create(null);

    for (let s = 1; s <= 4; s++) {
      if (s === excludeSlot) continue;
      const icId = slots[s];
      if (!icId || !IC_DATABASE[icId]) continue;
      const ic = IC_DATABASE[icId];
      const outMap = activeSlotOutputs[s];
      if (!outMap) continue;
      for (let i = 0; i < ic.outputPins.length; i++) {
        const icPin = ic.outputPins[i];
        const val = outMap[icPin];
        if (val === '0' || val === '1' || val === 'X') {
          const sock = 'zif-' + s + '-p' + icPinToZifPin(ic.pinsCount, icPin);
          const nId = socketToNetId[sock];
          if (!icDriversByNet[nId]) icDriversByNet[nId] = [];
          icDriversByNet[nId].push({ source: sock, val: val, rail: null, slot: s });
        }
      }
    }

    const netStateMap = Object.create(null);
    const shortList = [];
    for (let i = 0; i < netKeys.length; i++) {
      const nId = netKeys[i];
      const netObj = nets[nId];
      const dyn = icDriversByNet[nId];
      const allDrivers = dyn ? netObj.fixedDrivers.concat(dyn) : netObj.fixedDrivers;
      const res = resolveDriversList(allDrivers);
      netStateMap[nId] = res.state;
      if (res.isShort && excludeSlot === 0) {
        const driverSources = allDrivers.map(function (d) { return d.source + '=' + d.val; });
        shortList.push({
          netId: nId,
          wireIds: netObj.wireIds.slice(),
          sockets: netObj.sockets.slice(),
          drivers: driverSources,
          message: 'Short circuit on ' + nId + ' (' + driverSources.join(' vs ') + ')'
        });
      }
    }
    return { netStateMap: netStateMap, shortCircuits: shortList };
  }

  function isSlotExternallyPowered(netlist, activeOutputs, slot) {
    const icId = slots[slot];
    if (!icId || !IC_DATABASE[icId]) return false;
    const ic = IC_DATABASE[icId];
    const vccNetId = netlist.socketToNetId['zif-' + slot + '-p' + icPinToZifPin(ic.pinsCount, ic.vccPin)];
    const gndNetId = netlist.socketToNetId['zif-' + slot + '-p' + icPinToZifPin(ic.pinsCount, ic.gndPin)];
    const vccNet = netlist.nets[vccNetId];
    const gndNet = netlist.nets[gndNetId];
    if (!vccNet.hasVcc5V || !gndNet.hasGnd || vccNetId === gndNetId) return false;
    const extCheck = resolveAllNets(netlist, activeOutputs, slot).netStateMap;
    return extCheck[vccNetId] === '1' && extCheck[gndNetId] === '0';
  }

  function gatherIcInputs(netlist, currentNetStates, slot, ic) {
    const icInputs = Object.create(null);
    for (let i = 0; i < ic.inputPins.length; i++) {
      const inPin = ic.inputPins[i];
      const sock = 'zif-' + slot + '-p' + icPinToZifPin(ic.pinsCount, inPin);
      let netVal = currentNetStates[netlist.socketToNetId[sock]];
      if (!strictMode && netVal === 'Z') netVal = '1';
      icInputs[inPin] = netVal;
    }
    return icInputs;
  }

  function outputsEqual(a, b) {
    const aKeys = Object.keys(a), bKeys = Object.keys(b);
    if (aKeys.length !== bKeys.length) return false;
    for (let i = 0; i < aKeys.length; i++) {
      if (a[aKeys[i]] !== b[aKeys[i]]) return false;
    }
    return true;
  }

  function buildOutputsSignature(activeOutputs) {
    let sig = '';
    for (let s = 1; s <= 4; s++) {
      sig += s + ':';
      const out = activeOutputs[s];
      const keys = Object.keys(out);
      for (let i = 0; i < keys.length; i++) sig += keys[i] + '=' + out[keys[i]] + ',';
      sig += ';';
    }
    return sig;
  }

  /**
   * Phase 1: State-seeded combinational relaxation (up to 40 passes) with oscillation cycle guard.
   */
  function settleCombinational(netlist, activeOutputs, slotPowered) {
    const seenSignatures = new Set();

    for (let pass = 0; pass < MAX_COMB_PASSES; pass++) {
      let changed = false;
      const currentNetStates = resolveAllNets(netlist, activeOutputs, 0).netStateMap;

      for (let s = 1; s <= 4; s++) {
        const icId = slots[s];
        if (!icId || !IC_DATABASE[icId]) {
          slotPowered[s] = false;
          if (Object.keys(activeOutputs[s]).length > 0) { activeOutputs[s] = {}; changed = true; }
          continue;
        }
        const ic = IC_DATABASE[icId];
        const powered = isSlotExternallyPowered(netlist, activeOutputs, s);
        if (slotPowered[s] !== powered) { slotPowered[s] = powered; changed = true; }

        if (!powered) {
          if (Object.keys(activeOutputs[s]).length > 0) { activeOutputs[s] = {}; changed = true; }
          continue;
        }
        if (ic.isSequential) continue;

        const icInputs = gatherIcInputs(netlist, currentNetStates, s, ic);
        const newOut = ic.evaluate(icInputs, {}, {});
        if (!outputsEqual(activeOutputs[s], newOut)) {
          activeOutputs[s] = newOut;
          changed = true;
        }
      }

      if (!changed && pass > 0) break;

      if (pass >= 2) {
        const sig = buildOutputsSignature(activeOutputs);
        if (seenSignatures.has(sig)) break; // Oscillation guard
        seenSignatures.add(sig);
      }
    }
  }

  function computeBcdDigit(pinPrefix) {
    if (!powerOn) return '';
    const sA = nodeStates[pinPrefix + '-A'], sB = nodeStates[pinPrefix + '-B'];
    const sC = nodeStates[pinPrefix + '-C'], sD = nodeStates[pinPrefix + '-D'];
    if (sA === 'X' || sB === 'X' || sC === 'X' || sD === 'X') return 'X';
    if (sA === 'Z' && sB === 'Z' && sC === 'Z' && sD === 'Z') return '';
    const val = (sA === '1' ? 1 : 0) + (sB === '1' ? 2 : 0) + (sC === '1' ? 4 : 0) + (sD === '1' ? 8 : 0);
    return val <= 9 ? String(val) : 'E';
  }

  /**
   * Two-Phase Circuit Evaluation:
   *  - Phase 1: 40-pass state-seeded combinational relaxation with oscillation guard
   *  - Phase 2: Up to 8 ripple sequential passes (synchronous simultaneous edge capture + ripple propagation)
   */
  function evaluate() {
    const netlist = buildNetlist();
    netIds = netlist.socketToNetId;

    if (!powerOn) {
      resetAllICInternalStates();
      icPowerStatus = { 1: false, 2: false, 3: false, 4: false };
      shortCircuits = [];
      const nextNodeStates = Object.create(null);
      for (let i = 0; i < CANONICAL_SOCKETS.length; i++) nextNodeStates[CANONICAL_SOCKETS[i]] = 'Z';
      nodeStates = nextNodeStates;
      const nextOutputs = {};
      for (let i = 1; i <= 10; i++) nextOutputs[i] = 'Z';
      outputs = nextOutputs;
      bcdDigits = { 1: '', 2: '' };

      const snapOff = getState();
      if (!silentMode) notifySubscribers(snapOff);
      return snapOff;
    }

    populateFixedDrivers(netlist.nets, netlist.socketToNetId);

    // Seed active outputs from committed outputs so SR latches & sequential pins hold cleanly
    const activeOutputs = {
      1: shallowCloneObj(slotCommittedOutputs[1]),
      2: shallowCloneObj(slotCommittedOutputs[2]),
      3: shallowCloneObj(slotCommittedOutputs[3]),
      4: shallowCloneObj(slotCommittedOutputs[4])
    };
    const stageSeq = {
      1: slotSeqState[1] ? shallowCloneObj(slotSeqState[1]) : null,
      2: slotSeqState[2] ? shallowCloneObj(slotSeqState[2]) : null,
      3: slotSeqState[3] ? shallowCloneObj(slotSeqState[3]) : null,
      4: slotSeqState[4] ? shallowCloneObj(slotSeqState[4]) : null
    };
    const slotPowered = { 1: false, 2: false, 3: false, 4: false };

    // Initial Phase 1: Settle combinational gates before inspecting clock edges
    settleCombinational(netlist, activeOutputs, slotPowered);

    // Phase 2: Two-Phase Clock-Edge Detection with up to 8 Ripple Passes
    for (let ripple = 0; ripple < MAX_RIPPLE_PASSES; ripple++) {
      const currentNetStates = resolveAllNets(netlist, activeOutputs, 0).netStateMap;
      const nextSeq = {};
      const nextOutputs = {};
      let anySeqOutputChanged = false;
      let anySeqStateChanged = false;

      for (let s = 1; s <= 4; s++) {
        const icId = slots[s];
        if (!icId || !IC_DATABASE[icId]) continue;
        const ic = IC_DATABASE[icId];
        if (!ic.isSequential) continue;

        const powered = isSlotExternallyPowered(netlist, activeOutputs, s);
        slotPowered[s] = powered;
        if (!powered) {
          nextSeq[s] = ic.createInitialState();
          nextOutputs[s] = {};
          if (Object.keys(activeOutputs[s]).length > 0) anySeqOutputChanged = true;
          continue;
        }

        const prevSnap = stageSeq[s] ? shallowCloneObj(stageSeq[s]) : ic.createInitialState();
        const candState = shallowCloneObj(prevSnap);
        const icInputs = gatherIcInputs(netlist, currentNetStates, s, ic);
        const newOut = ic.evaluate(icInputs, candState, prevSnap);

        nextSeq[s] = candState;
        nextOutputs[s] = newOut;
        if (!outputsEqual(activeOutputs[s], newOut)) anySeqOutputChanged = true;
        if (!outputsEqual(prevSnap, candState)) anySeqStateChanged = true;
      }

      // Commit this ripple step's sequential outputs & clock states simultaneously
      for (let s = 1; s <= 4; s++) {
        if (nextSeq[s] !== undefined) {
          stageSeq[s] = nextSeq[s];
          activeOutputs[s] = nextOutputs[s];
        }
      }

      if (anySeqOutputChanged) {
        // Propagate updated Q / QA outputs through combinational logic & wires to downstream clocks
        settleCombinational(netlist, activeOutputs, slotPowered);
      } else if (!anySeqStateChanged || ripple > 0) {
        break;
      }
    }

    // Final net resolution & commit
    const finalRes = resolveAllNets(netlist, activeOutputs, 0);
    const finalNetStates = finalRes.netStateMap;

    for (let s = 1; s <= 4; s++) {
      const icId = slots[s];
      if (!icId || !IC_DATABASE[icId] || !slotPowered[s]) {
        icPowerStatus[s] = false;
        slotSeqState[s] = (icId && IC_DATABASE[icId]) ? IC_DATABASE[icId].createInitialState() : null;
        slotCommittedOutputs[s] = {};
        continue;
      }
      const ic = IC_DATABASE[icId];
      const vccNetId = netlist.socketToNetId['zif-' + s + '-p' + icPinToZifPin(ic.pinsCount, ic.vccPin)];
      const gndNetId = netlist.socketToNetId['zif-' + s + '-p' + icPinToZifPin(ic.pinsCount, ic.gndPin)];
      icPowerStatus[s] = (finalNetStates[vccNetId] !== 'X' && finalNetStates[gndNetId] !== 'X');
      slotSeqState[s] = stageSeq[s] ? shallowCloneObj(stageSeq[s]) : ic.createInitialState();
      slotCommittedOutputs[s] = shallowCloneObj(activeOutputs[s]);
    }

    shortCircuits = finalRes.shortCircuits;
    const nextNodeStates = Object.create(null);
    for (let i = 0; i < CANONICAL_SOCKETS.length; i++) {
      nextNodeStates[CANONICAL_SOCKETS[i]] = finalNetStates[netlist.socketToNetId[CANONICAL_SOCKETS[i]]];
    }
    nodeStates = nextNodeStates;

    const nextOutputs = {};
    for (let i = 1; i <= 10; i++) nextOutputs[i] = nodeStates['out-' + i];
    outputs = nextOutputs;
    bcdDigits = { 1: computeBcdDigit('bcd1'), 2: computeBcdDigit('bcd2') };

    const snapshot = getState();
    if (!silentMode) notifySubscribers(snapshot);
    return snapshot;
  }

  function buildOutputsSnapshot() {
    const outObj = {};
    for (let i = 1; i <= 10; i++) {
      const val = outputs[i] || 'Z';
      outObj[i] = val;
      Object.defineProperty(outObj, 'out-' + i, { value: val, enumerable: false, configurable: true });
    }
    return outObj;
  }

  function buildBcdSnapshot() {
    const d1 = bcdDigits[1] !== undefined ? bcdDigits[1] : '';
    const d2 = bcdDigits[2] !== undefined ? bcdDigits[2] : '';
    const bcdObj = { 1: d1, 2: d2 };
    Object.defineProperties(bcdObj, {
      bcd1: { value: d1, enumerable: false, configurable: true },
      bcd2: { value: d2, enumerable: false, configurable: true },
      digit1: { value: d1, enumerable: false, configurable: true },
      digit2: { value: d2, enumerable: false, configurable: true }
    });
    return bcdObj;
  }

  function getState() {
    return {
      powerOn: powerOn,
      strictMode: strictMode,
      switches: shallowCloneObj(switches),
      monoPressed: monoPressed,
      clocks: shallowCloneObj(clocks),
      slots: shallowCloneObj(slots),
      wires: wires.map(function (w) { return { id: w.id, from: w.from, to: w.to, color: w.color }; }),
      nodeStates: shallowCloneObj(nodeStates),
      netIds: shallowCloneObj(netIds),
      shortCircuits: shortCircuits.map(function (sc) {
        return { netId: sc.netId, wireIds: sc.wireIds.slice(), sockets: sc.sockets.slice(), drivers: sc.drivers.slice(), message: sc.message };
      }),
      icPowerStatus: shallowCloneObj(icPowerStatus),
      outputs: buildOutputsSnapshot(),
      bcdDigits: buildBcdSnapshot()
    };
  }

  function notifySubscribers(snapshot) {
    subscribers.forEach(function (fn) {
      try { fn(snapshot); } catch (err) {
        if (typeof console !== 'undefined' && console.error) console.error('CircuitEngine subscriber error:', err);
      }
    });
  }

  /* =========================================================================
   * 5. PUBLIC API METHODS (WIRE-PRESERVING insertIC/removeIC & SELF-TEST)
   * ========================================================================= */

  function setPower(bool) {
    powerOn = Boolean(bool);
    if (!powerOn) { clocks = createInitialClocks(); monoPressed = false; resetAllICInternalStates(); }
    return evaluate();
  }

  function setStrictMode(bool) { strictMode = Boolean(bool); return evaluate(); }

  function setSwitch(index1to10, val0or1) {
    const idx = Number(index1to10);
    if (!Number.isInteger(idx) || idx < 1 || idx > 10) return getState();
    switches[idx] = val0or1 === undefined ? (switches[idx] ? 0 : 1) : ((val0or1 === 1 || val0or1 === '1' || val0or1 === true) ? 1 : 0);
    return evaluate();
  }

  function setMonoPulse(isPressedBool) { monoPressed = Boolean(isPressedBool); return evaluate(); }

  function tickClock(channelId) {
    if (typeof channelId !== 'string') return getState();
    const normalized = channelId.indexOf('clk-') === 0 ? channelId : ('clk-' + channelId);
    if (Object.prototype.hasOwnProperty.call(clocks, normalized)) {
      clocks[normalized] = clocks[normalized] === 1 ? 0 : 1;
      return evaluate();
    }
    return getState();
  }

  // Wire-preserving IC insert / hot-swap
  function insertIC(slot1to4, icId) {
    const s = Number(slot1to4);
    if (!Number.isInteger(s) || s < 1 || s > 4) return false;
    const key = String(icId).trim();
    if (!IC_DATABASE[key]) return false;
    slots[s] = key;
    slotSeqState[s] = IC_DATABASE[key].createInitialState();
    slotCommittedOutputs[s] = {};
    evaluate();
    return true;
  }

  // Wire-preserving IC removal
  function removeIC(slot1to4) {
    const s = Number(slot1to4);
    if (!Number.isInteger(s) || s < 1 || s > 4) return false;
    slots[s] = null;
    slotSeqState[s] = null;
    slotCommittedOutputs[s] = {};
    evaluate();
    return true;
  }

  function addWire(fromId, toId, color) {
    if (typeof fromId !== 'string' || typeof toId !== 'string') return null;
    if (!SOCKET_META[fromId] || !SOCKET_META[toId] || fromId === toId) return null;
    for (let i = 0; i < wires.length; i++) {
      const w = wires[i];
      if ((w.from === fromId && w.to === toId) || (w.from === toId && w.to === fromId)) return null;
    }
    wireSeq++;
    const wireId = 'wire-' + wireSeq;
    const wireColor = (typeof color === 'string' && color.trim().length > 0)
      ? color.trim() : DEFAULT_WIRE_COLORS[(wireSeq - 1) % DEFAULT_WIRE_COLORS.length];
    wires.push({ id: wireId, from: fromId, to: toId, color: wireColor });
    evaluate();
    return wireId;
  }

  function removeWire(wireId) {
    const idx = wires.findIndex(function (w) { return w.id === wireId; });
    if (idx === -1) return false;
    wires.splice(idx, 1);
    evaluate();
    return true;
  }

  function undoLastWire() {
    if (wires.length === 0) return null;
    const removed = wires.pop();
    evaluate();
    return { id: removed.id, from: removed.from, to: removed.to, color: removed.color };
  }

  function clearWires() { wires = []; evaluate(); return true; }

  function resetAll() {
    powerOn = false;
    strictMode = true;
    switches = createInitialSwitches();
    monoPressed = false;
    clocks = createInitialClocks();
    slots = { 1: null, 2: null, 3: null, 4: null };
    wires = [];
    wireSeq = 0;
    resetAllICInternalStates();
    return evaluate();
  }

  function getSocketInfo(socketId) {
    const meta = SOCKET_META[socketId];
    if (!meta) return null;
    const slot = meta.slot, zifPin = meta.zifPin;
    let icId = null, icPin = null, icPinLabel = null;
    if (slot !== null) {
      icId = slots[slot] || null;
      if (zifPin !== null && icId && IC_DATABASE[icId]) {
        const ic = IC_DATABASE[icId];
        icPin = zifPinToIcPin(ic.pinsCount, zifPin);
        icPinLabel = icPin !== null ? (ic.pinLabels[icPin] || null) : 'NC';
      }
    }
    return {
      socketId: socketId, label: meta.label, slot: slot, zifPin: zifPin,
      icId: icId, icPin: icPin, icPinLabel: icPinLabel,
      state: nodeStates[socketId] || 'Z', netId: netIds[socketId] || null
    };
  }

  function exportJSON() {
    return JSON.stringify({
      version: 1, powerOn: powerOn, strictMode: strictMode,
      switches: shallowCloneObj(switches), monoPressed: monoPressed,
      clocks: shallowCloneObj(clocks), slots: shallowCloneObj(slots),
      wires: wires.map(function (w) { return { id: w.id, from: w.from, to: w.to, color: w.color }; })
    }, null, 2);
  }

  function importJSON(jsonStr) {
    const parsed = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Invalid circuit JSON: expected a configuration object.');
    }
    const nextPowerOn = Boolean(parsed.powerOn);
    const nextStrictMode = parsed.strictMode !== undefined ? Boolean(parsed.strictMode) : true;
    const nextSwitches = createInitialSwitches();
    if (parsed.switches && typeof parsed.switches === 'object') {
      for (let i = 1; i <= 10; i++) {
        const v = parsed.switches[i];
        nextSwitches[i] = (v === 1 || v === '1' || v === true) ? 1 : 0;
      }
    }
    const nextMonoPressed = nextPowerOn ? Boolean(parsed.monoPressed) : false;
    const nextClocks = createInitialClocks();
    if (nextPowerOn && parsed.clocks && typeof parsed.clocks === 'object') {
      CLOCK_CHANNELS.forEach(function (ch) {
        const v = parsed.clocks[ch];
        nextClocks[ch] = (v === 1 || v === '1' || v === true) ? 1 : 0;
      });
    }
    const nextSlots = { 1: null, 2: null, 3: null, 4: null };
    if (parsed.slots && typeof parsed.slots === 'object') {
      for (let s = 1; s <= 4; s++) {
        const cand = parsed.slots[s];
        if (cand !== null && cand !== undefined && IC_DATABASE[String(cand)]) nextSlots[s] = String(cand);
      }
    }
    const nextWires = [], seenPairs = new Set(), seenIds = new Set();
    let maxSeq = 0;
    if (Array.isArray(parsed.wires)) {
      for (let i = 0; i < parsed.wires.length; i++) {
        const item = parsed.wires[i];
        if (!item || typeof item.from !== 'string' || typeof item.to !== 'string') continue;
        if (!SOCKET_META[item.from] || !SOCKET_META[item.to] || item.from === item.to) continue;
        const pairKey = item.from < item.to ? (item.from + '|' + item.to) : (item.to + '|' + item.from);
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);
        let id = (typeof item.id === 'string' && item.id.trim() && !seenIds.has(item.id.trim())) ? item.id.trim() : null;
        if (id) {
          const m = /^wire-(\d+)$/.exec(id);
          if (m && parseInt(m[1], 10) > maxSeq) maxSeq = parseInt(m[1], 10);
        } else { maxSeq++; id = 'wire-' + maxSeq; }
        seenIds.add(id);
        const color = (typeof item.color === 'string' && item.color.trim())
          ? item.color.trim() : DEFAULT_WIRE_COLORS[nextWires.length % DEFAULT_WIRE_COLORS.length];
        nextWires.push({ id: id, from: item.from, to: item.to, color: color });
      }
    }
    powerOn = nextPowerOn; strictMode = nextStrictMode; switches = nextSwitches;
    monoPressed = nextMonoPressed; clocks = nextClocks; slots = nextSlots;
    wires = nextWires; wireSeq = Math.max(maxSeq, nextWires.length);
    resetAllICInternalStates();
    evaluate();
    return true;
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return function () {};
    subscribers.add(fn);
    return function unsubscribe() { subscribers.delete(fn); };
  }

  /* =========================================================================
   * 6. NON-DESTRUCTIVE 22-IC & ENGINE SELF-TEST DIAGNOSTICS
   * ========================================================================= */

  function runSelfTest() {
    const t0 = Date.now();
    // Full non-destructive snapshot of user workspace
    const saved = {
      powerOn: powerOn,
      strictMode: strictMode,
      switches: shallowCloneObj(switches),
      monoPressed: monoPressed,
      clocks: shallowCloneObj(clocks),
      slots: shallowCloneObj(slots),
      wires: wires.map(function (w) { return { id: w.id, from: w.from, to: w.to, color: w.color }; }),
      wireSeq: wireSeq,
      slotSeqState: {
        1: slotSeqState[1] ? shallowCloneObj(slotSeqState[1]) : null,
        2: slotSeqState[2] ? shallowCloneObj(slotSeqState[2]) : null,
        3: slotSeqState[3] ? shallowCloneObj(slotSeqState[3]) : null,
        4: slotSeqState[4] ? shallowCloneObj(slotSeqState[4]) : null
      },
      slotCommittedOutputs: {
        1: shallowCloneObj(slotCommittedOutputs[1]),
        2: shallowCloneObj(slotCommittedOutputs[2]),
        3: shallowCloneObj(slotCommittedOutputs[3]),
        4: shallowCloneObj(slotCommittedOutputs[4])
      }
    };

    const results = [];
    function runCheck(name, fn) {
      try {
        const detail = fn();
        results.push({ name: name, passed: true, detail: detail || 'OK' });
      } catch (err) {
        results.push({ name: name, passed: false, detail: err && err.message ? err.message : String(err) });
      }
    }
    function ok(cond, msg) { if (!cond) throw new Error(msg); }

    silentMode = true;
    try {
      // 1. Verify 22 ICs present & 14-pin-in-16-pin ZIF mapping
      runCheck('Database & 14-Pin ZIF Mapping', function () {
        const ids = Object.keys(IC_DATABASE);
        ok(ids.length === 22, 'Expected 22 ICs, found ' + ids.length);
        ok(icPinToZifPin(14, 14) === 16 && icPinToZifPin(14, 8) === 10, '14-pin shift mismatch');
        ok(zifPinToIcPin(14, 8) === null && zifPinToIcPin(14, 9) === null, 'ZIF 8/9 must be NC');
        ok(icPinToZifPin(14, 5) === 5 && icPinToZifPin(14, 10) === 12, '7490 center power ZIF mapping');
        return '22 ICs registered; 14-pin & 16-pin ZIF shifts verified';
      });

      // 2. Direct unit verification of all 18 combinational ICs (including controlling 4-state logic)
      const combTests = [
        ['7400 (Quad NAND)', function () {
          const r = IC_DATABASE['7400'].evaluate({ 1: '1', 2: '1', 4: '0', 5: 'Z', 9: '1', 10: 'Z' });
          ok(r[3] === '0' && r[6] === '1' && r[8] === 'Z', '7400 mismatch');
        }],
        ['7402 (Quad NOR Reversed)', function () {
          const r = IC_DATABASE['7402'].evaluate({ 2: '0', 3: '0', 5: '1', 6: 'Z', 8: '0', 9: 'Z' });
          ok(r[1] === '1' && r[4] === '0' && r[10] === 'Z', '7402 mismatch');
        }],
        ['7404 (Hex NOT)', function () {
          const r = IC_DATABASE['7404'].evaluate({ 1: '0', 3: '1', 5: 'Z', 9: 'X' });
          ok(r[2] === '1' && r[4] === '0' && r[6] === 'Z' && r[8] === 'X', '7404 mismatch');
        }],
        ['7408 (Quad AND)', function () {
          const r = IC_DATABASE['7408'].evaluate({ 1: '1', 2: '1', 4: '0', 5: 'Z', 9: '1', 10: 'Z' });
          ok(r[3] === '1' && r[6] === '0' && r[8] === 'Z', '7408 mismatch');
        }],
        ['7410 (Triple 3-In NAND)', function () {
          const r = IC_DATABASE['7410'].evaluate({ 1: '1', 2: '1', 13: '1', 3: '0', 4: 'Z', 5: 'Z' });
          ok(r[12] === '0' && r[6] === '1', '7410 mismatch');
        }],
        ['7411 (Triple 3-In AND)', function () {
          const r = IC_DATABASE['7411'].evaluate({ 1: '1', 2: '1', 13: '1', 3: '0', 4: 'Z', 5: 'Z' });
          ok(r[12] === '1' && r[6] === '0', '7411 mismatch');
        }],
        ['7420 (Dual 4-In NAND)', function () {
          const r = IC_DATABASE['7420'].evaluate({ 1: '1', 2: '1', 4: '1', 5: '1', 9: '0', 10: 'Z', 12: 'Z', 13: 'Z' });
          ok(r[6] === '0' && r[8] === '1', '7420 mismatch');
        }],
        ['7421 (Dual 4-In AND)', function () {
          const r = IC_DATABASE['7421'].evaluate({ 1: '1', 2: '1', 4: '1', 5: '1', 9: '0', 10: 'Z', 12: '1', 13: '1' });
          ok(r[6] === '1' && r[8] === '0', '7421 mismatch');
        }],
        ['7427 (Triple 3-In NOR)', function () {
          const r = IC_DATABASE['7427'].evaluate({ 1: '0', 2: '0', 13: '0', 3: '1', 4: 'Z', 5: 'Z', 9: '0', 10: '0', 11: 'Z' });
          ok(r[12] === '1' && r[6] === '0' && r[8] === 'Z', '7427 mismatch');
        }],
        ['7432 (Quad OR)', function () {
          const r = IC_DATABASE['7432'].evaluate({ 1: '0', 2: '0', 4: '1', 5: 'Z', 9: '0', 10: 'Z' });
          ok(r[3] === '0' && r[6] === '1' && r[8] === 'Z', '7432 mismatch');
        }],
        ['7486 (Quad XOR)', function () {
          const r = IC_DATABASE['7486'].evaluate({ 1: '1', 2: '0', 4: '1', 5: '1', 9: '0', 10: 'Z' });
          ok(r[3] === '1' && r[6] === '0' && r[8] === 'Z', '7486 mismatch');
        }],
        ['74266 (Quad XNOR, 2Y=Pin 4)', function () {
          const r = IC_DATABASE['74266'].evaluate({ 1: '0', 2: '0', 5: '1', 6: '0', 8: '1', 9: '1', 12: '0', 13: '1' });
          ok(r[3] === '1' && r[4] === '0' && r[10] === '1' && r[11] === '0', '74266 pinout/logic mismatch');
        }],
        ['7483 (4-Bit Adder)', function () {
          // 9 (1001) + 7 (0111) + 1 = 17 (C4=1, S=0001)
          const r = IC_DATABASE['7483'].evaluate({ 1: '1', 3: '0', 8: '0', 10: '1', 16: '0', 4: '1', 7: '1', 11: '1', 13: '1' });
          ok(r[14] === '1' && r[15] === '0' && r[2] === '0' && r[6] === '0' && r[9] === '1', '7483 9+7+1 mismatch');
        }],
        ['7485 (4-Bit Comparator)', function () {
          const ic = IC_DATABASE['7485'];
          // A=1010 (10) > B=0111 (7)
          let r = ic.evaluate({ 15:'1', 13:'0', 12:'1', 10:'0', 1:'0', 14:'1', 11:'1', 9:'1', 2:'0', 3:'1', 4:'0' });
          ok(r[5] === '1' && r[6] === '0' && r[7] === '0', '7485 A>B fail');
          // A=0101 (5) < B=1000 (8)
          r = ic.evaluate({ 15:'0', 13:'1', 12:'0', 10:'1', 1:'1', 14:'0', 11:'0', 9:'0', 2:'0', 3:'1', 4:'0' });
          ok(r[5] === '0' && r[6] === '0' && r[7] === '1', '7485 A<B fail');
          // A=1100 == B=1100 with I_A=B=1
          r = ic.evaluate({ 15:'1', 13:'1', 12:'0', 10:'0', 1:'1', 14:'1', 11:'0', 9:'0', 2:'0', 3:'1', 4:'0' });
          ok(r[5] === '0' && r[6] === '1' && r[7] === '0', '7485 A=B fail');
        }],
        ['74138 (3:8 Decoder)', function () {
          const r = IC_DATABASE['74138'].evaluate({ 1: '1', 2: '0', 3: '1', 4: '0', 5: '0', 6: '1' }); // idx 5 -> Y5' (pin 10)=0
          ok(r[10] === '0' && r[15] === '1' && r[7] === '1', '74138 idx 5 mismatch');
        }],
        ['74139 (Dual 2:4 Decoder)', function () {
          const r = IC_DATABASE['74139'].evaluate({ 1: '0', 2: '1', 3: '1', 15: '1', 14: '0', 13: '0' });
          ok(r[7] === '0' && r[4] === '1' && r[12] === '1', '74139 mismatch');
        }],
        ['74151 (8:1 MUX)', function () {
          const r = IC_DATABASE['74151'].evaluate({ 7: '0', 9: '1', 10: '0', 11: '1', 14: '1' }); // D5=1
          ok(r[5] === '1' && r[6] === '0', '74151 D5 mismatch');
        }],
        ['74153 (Dual 4:1 MUX)', function () {
          const r = IC_DATABASE['74153'].evaluate({ 1: '0', 15: '0', 2: '1', 14: '0', 4: '1', 12: '0' }); // sel 2
          ok(r[7] === '1' && r[9] === '0', '74153 sel 2 mismatch');
        }]
      ];
      for (let i = 0; i < combTests.length; i++) runCheck(combTests[i][0], combTests[i][1]);

      // 3. Feedback Latches (7400 NAND SR Latch & 7402 NOR SR Latch Hold)
      runCheck('Feedback SR Latches (7400 & 7402 Hold)', function () {
        resetAll();
        insertIC(1, '7400');
        addWire('zif-1-vcc', 'zif-1-p16'); addWire('zif-1-gnd', 'zif-1-p7');
        addWire('in-1', 'zif-1-p1'); addWire('zif-1-p6', 'zif-1-p2');
        addWire('zif-1-p3', 'zif-1-p4'); addWire('in-2', 'zif-1-p5');
        addWire('zif-1-p3', 'out-1'); addWire('zif-1-p6', 'out-2');
        setSwitch(1, 0); setSwitch(2, 1); setPower(true);
        ok(outputs[1] === '1' && outputs[2] === '0', '7400 SR Set fail');
        setSwitch(1, 1); // Hold (1,1)
        ok(outputs[1] === '1' && outputs[2] === '0', '7400 SR Hold fail');

        insertIC(2, '7402');
        addWire('zif-2-vcc', 'zif-2-p16'); addWire('zif-2-gnd', 'zif-2-p7');
        addWire('in-3', 'zif-2-p2'); addWire('zif-2-p4', 'zif-2-p3');
        addWire('zif-2-p1', 'zif-2-p5'); addWire('in-4', 'zif-2-p6');
        addWire('zif-2-p1', 'out-3'); addWire('zif-2-p4', 'out-4');
        setSwitch(3, 1); setSwitch(4, 0); // Reset -> Q(out-3)=0, Q'(out-4)=1
        ok(outputs[3] === '0' && outputs[4] === '1', '7402 SR Reset fail');
        setSwitch(3, 0); // Hold (0,0)
        ok(outputs[3] === '0' && outputs[4] === '1', '7402 SR Hold fail');
        return '7400 NAND & 7402 NOR latches converge and hold memory';
      });

      // 4. Multi-Slot Cascade + Wire-Preserving Chip Hot-Swap
      runCheck('Multi-Slot Cascade & Wire-Preserving Hot-Swap', function () {
        resetAll();
        insertIC(1, '7408'); insertIC(2, '7404');
        addWire('zif-1-vcc', 'zif-1-p16'); addWire('zif-1-gnd', 'zif-1-p7');
        addWire('zif-2-vcc', 'zif-2-p16'); addWire('zif-2-gnd', 'zif-2-p7');
        addWire('in-1', 'zif-1-p1'); addWire('in-2', 'zif-1-p2');
        addWire('zif-1-p3', 'zif-2-p1'); addWire('zif-2-p2', 'out-1');
        setSwitch(1, 1); setSwitch(2, 0); setPower(true);
        ok(outputs[1] === '1', '7408(1&0=0)->7404->1 fail');
        const wireCountBefore = wires.length;
        // Hot-swap 7408 -> 7432 without touching wires!
        insertIC(1, '7432');
        ok(wires.length === wireCountBefore, 'insertIC dropped wires during hot-swap');
        ok(outputs[1] === '0', '7432(1|0=1)->7404->0 fail after hot-swap');
        // Hot-swap 7432 -> 74266 (XNOR: 1 XNOR 0 = 0 -> 7404 -> 1)
        insertIC(1, '74266');
        ok(outputs[1] === '1', '74266 hot-swap fail');
        return '4-state cascade & wire-preserving 7408→7432→74266 swap verified';
      });

      // 5. 7474 D-FF & 7495 Shift Register
      runCheck('7474 D-FF & 7495 Shift Register', function () {
        resetAll();
        insertIC(1, '7474');
        addWire('zif-1-vcc', 'zif-1-p16'); addWire('zif-1-gnd', 'zif-1-p7');
        addWire('zif-1-vcc', 'zif-1-p1'); addWire('zif-1-vcc', 'zif-1-p4');
        addWire('in-1', 'zif-1-p2'); addWire('mono-hi', 'zif-1-p3'); addWire('zif-1-p5', 'out-1');
        setSwitch(1, 1); setPower(true);
        setMonoPulse(true); setMonoPulse(false);
        ok(outputs[1] === '1', '7474 rising edge latch fail');

        insertIC(2, '7495');
        addWire('zif-2-vcc', 'zif-2-p16'); addWire('zif-2-gnd', 'zif-2-p7');
        addWire('in-2', 'zif-2-p6'); addWire('in-3', 'zif-2-p1');
        addWire('pwr-5v', 'zif-2-p2'); addWire('pwr-gnd-1', 'zif-2-p3');
        addWire('pwr-5v', 'zif-2-p4'); addWire('pwr-gnd-1', 'zif-2-p5');
        addWire('mono-lo', 'zif-2-p10'); addWire('mono-lo', 'zif-2-p11');
        addWire('zif-2-p15', 'out-2'); addWire('zif-2-p14', 'out-3');
        addWire('zif-2-p13', 'out-4'); addWire('zif-2-p12', 'out-5');
        setSwitch(2, 1); // M=1 Parallel load 1010
        setMonoPulse(true); setMonoPulse(false);
        ok(outputs[2] === '1' && outputs[3] === '0' && outputs[4] === '1' && outputs[5] === '0', '7495 parallel load fail');
        setSwitch(2, 0); setSwitch(3, 1); // Shift right DS=1 -> 1101
        setMonoPulse(true); setMonoPulse(false);
        ok(outputs[2] === '1' && outputs[3] === '1' && outputs[4] === '0' && outputs[5] === '1', '7495 shift right fail');
        return '7474 +edge & 7495 parallel-load/right-shift verified';
      });

      // 6. 7476 Two-Stage Ripple Counter
      runCheck('7476 Cascaded Ripple Counter', function () {
        resetAll();
        insertIC(1, '7476');
        addWire('zif-1-vcc', 'zif-1-p5'); addWire('zif-1-gnd', 'zif-1-p13');
        [2, 3, 4, 16, 7, 8, 9, 12].forEach(function (p) { addWire('zif-1-vcc', 'zif-1-p' + p); });
        addWire('mono-lo', 'zif-1-p1'); addWire('zif-1-p15', 'zif-1-p6');
        addWire('zif-1-p15', 'bcd1-A'); addWire('zif-1-p11', 'bcd1-B');
        setPower(true);
        const seq = ['1', '2', '3', '0'];
        for (let i = 0; i < seq.length; i++) {
          setMonoPulse(true); setMonoPulse(false);
          ok(bcdDigits[1] === seq[i], '7476 ripple expected ' + seq[i] + ', got ' + bcdDigits[1]);
        }
        return '7476 1Q→2CLK ripple sequence 0→1→2→3→0 verified';
      });

      // 7. 7490 Decade Ripple Counter (QA->CKB, Center Power VCC=5/GND=10, BCD 0..9->0 + R9/R0)
      runCheck('7490 Decade Ripple Counter (QA→CKB)', function () {
        resetAll();
        insertIC(1, '7490');
        // 14-pin ZIF map: VCC=5->p5, GND=10->p12, CKA=14->p16, QA=12->p14, CKB=1->p1, QB=9->p11, QC=8->p10, QD=11->p13
        addWire('zif-1-vcc', 'zif-1-p5');
        addWire('zif-1-gnd', 'zif-1-p12');
        addWire('in-1', 'zif-1-p2'); addWire('in-1', 'zif-1-p3'); // R0(1), R0(2)
        addWire('in-2', 'zif-1-p6'); addWire('in-2', 'zif-1-p7'); // R9(1), R9(2)
        addWire('mono-lo', 'zif-1-p16'); // CKA
        addWire('zif-1-p14', 'zif-1-p1'); // QA -> CKB ripple!
        addWire('zif-1-p14', 'bcd1-A'); addWire('zif-1-p11', 'bcd1-B');
        addWire('zif-1-p10', 'bcd1-C'); addWire('zif-1-p13', 'bcd1-D');
        setSwitch(1, 0); setSwitch(2, 0); setPower(true);
        ok(bcdDigits[1] === '0', '7490 initial 0 fail');
        for (let step = 1; step <= 10; step++) {
          setMonoPulse(true); setMonoPulse(false);
          const expected = String(step % 10);
          ok(bcdDigits[1] === expected, '7490 pulse ' + step + ' expected ' + expected + ', got ' + bcdDigits[1]);
        }
        setSwitch(2, 1); // Set to 9
        ok(bcdDigits[1] === '9', '7490 R9 set-to-9 fail');
        setSwitch(2, 0); setSwitch(1, 1); // Reset to 0
        ok(bcdDigits[1] === '0', '7490 R0 reset-to-0 fail');
        return '7490 center power, QA→CKB 0..9→0 decade ripple & R0/R9 verified';
      });
    } finally {
      // Restore exact user workspace state cleanly
      powerOn = saved.powerOn;
      strictMode = saved.strictMode;
      switches = saved.switches;
      monoPressed = saved.monoPressed;
      clocks = saved.clocks;
      slots = saved.slots;
      wires = saved.wires;
      wireSeq = saved.wireSeq;
      slotSeqState = saved.slotSeqState;
      slotCommittedOutputs = saved.slotCommittedOutputs;
      evaluate();
      silentMode = false;
    }

    const passedCount = results.filter(function (r) { return r.passed; }).length;
    return {
      passed: passedCount === results.length,
      total: results.length,
      passedCount: passedCount,
      failedCount: results.length - passedCount,
      durationMs: Date.now() - t0,
      results: results
    };
  }

  const CircuitEngine = {
    setPower: setPower,
    setStrictMode: setStrictMode,
    setSwitch: setSwitch,
    setMonoPulse: setMonoPulse,
    tickClock: tickClock,
    insertIC: insertIC,
    removeIC: removeIC,
    addWire: addWire,
    removeWire: removeWire,
    undoLastWire: undoLastWire,
    clearWires: clearWires,
    resetAll: resetAll,
    evaluate: evaluate,
    getState: getState,
    getSocketInfo: getSocketInfo,
    icPinToZifPin: icPinToZifPin,
    zifPinToIcPin: zifPinToIcPin,
    exportJSON: exportJSON,
    importJSON: importJSON,
    subscribe: subscribe,
    runSelfTest: runSelfTest
  };

  evaluate();

  global.IC_DATABASE = IC_DATABASE;
  global.CircuitEngine = CircuitEngine;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { IC_DATABASE: IC_DATABASE, CircuitEngine: CircuitEngine };
  }
})(typeof window !== 'undefined' ? window : globalThis);
