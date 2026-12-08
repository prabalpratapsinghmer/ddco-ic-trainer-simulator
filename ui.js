/**
 * DDCO Digital IC Trainer Kit Simulator — Module 2: Hardware UI, Hot-Swap, Wiring Log & SVG Patch-Cord Engine
 * Pure Vanilla JavaScript (Zero external dependencies, file:// compatible)
 *
 * Depends on: window.IC_DATABASE, window.CircuitEngine (from engine.js)
 * Exposes:    window.TrainerUI (shared hooks for labs.js)
 */
(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const VCC_COLOR = '#e53935';
  const GND_COLOR = '#212121';
  const VCC_SOCKET_IDS = new Set(['zif-1-vcc', 'zif-2-vcc', 'zif-3-vcc', 'zif-4-vcc', 'pwr-5v']);
  const GND_SOCKET_IDS = new Set(['zif-1-gnd', 'zif-2-gnd', 'zif-3-gnd', 'zif-4-gnd', 'pwr-gnd-1', 'pwr-gnd-2', 'clk-gnd']);

  const SEVEN_SEG_MAP = {
    '':  [0, 0, 0, 0, 0, 0, 0], '0': [1, 1, 1, 1, 1, 1, 0], '1': [0, 1, 1, 0, 0, 0, 0],
    '2': [1, 1, 0, 1, 1, 0, 1], '3': [1, 1, 1, 1, 0, 0, 1], '4': [0, 1, 1, 0, 0, 1, 1],
    '5': [1, 0, 1, 1, 0, 1, 1], '6': [1, 0, 1, 1, 1, 1, 1], '7': [1, 1, 1, 0, 0, 0, 0],
    '8': [1, 1, 1, 1, 1, 1, 1], '9': [1, 1, 1, 1, 0, 1, 1], 'E': [1, 0, 0, 1, 1, 1, 1],
    'X': [0, 1, 1, 0, 1, 1, 1]
  };

  const IC_TRAY_GROUPS = [
    { title: 'Basic & Universal Gates (12)', ids: ['7400', '7402', '7404', '7408', '7410', '7411', '7420', '7421', '7427', '7432', '7486', '74266'] },
    { title: 'Combinational MSI (6)', ids: ['7483', '7485', '74138', '74139', '74151', '74153'] },
    { title: 'Sequential — FFs, Counters & Registers (4)', ids: ['7474', '7476', '7490', '7495'] }
  ];

  const CLOCK_SCHEDULE = [
    { id: 'clk-1hz', halfPeriodMs: 500 },
    { id: 'clk-10hz', halfPeriodMs: 50 },
    { id: 'clk-100hz', halfPeriodMs: 20 },
    { id: 'clk-1khz', halfPeriodMs: 12 },
    { id: 'clk-10khz', halfPeriodMs: 6 }
  ];

  let activeWireColor = VCC_COLOR;
  let autoColorPower = true;
  let logicProbeActive = false;
  let signalFlowActive = false;
  let wiresVisible = true;
  let monoModeOneShot = false;
  let monoPulseTimer = null;
  let clockRunning = true;
  let clockHeartbeatTimer = null;
  const clockNextTick = Object.create(null);

  let pendingFromId = null;
  let previewPointer = { x: 0, y: 0 };
  let hoveredSocketId = null;
  let snapTargetSocketId = null;
  let hoveredWireId = null;
  let activeModalIc = null;
  let activeModalSlot = null;
  let wireRenderRaf = null;
  let pointerMoveRaf = null;
  let latestPointerEvent = null;
  let highlightTimer = null;
  let lastState = null;

  let socketCenterCache = null;
  let cachedKitSize = { width: 0, height: 0 };
  let wireGeometryDirty = true;
  const wireDomMap = Object.create(null);
  let lastTooltipKey = '';
  let lastWiringLogSig = '';

  const pinoutCallbacks = [];
  const socketElementMap = Object.create(null);
  const bcdDigitSegments = { 1: {}, 2: {} };
  const outputLedEls = {};
  const switchToggleEls = {};
  const switchDotEls = {};
  const zifSlotEls = {};
  const slotStatusPillEls = {};

  let audioCtx = null;

  /* =========================================================================
   * WEB AUDIO API — TACTILE CLICKS & PROBE TONES
   * ========================================================================= */

  function ensureAudioContext() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
      return audioCtx;
    }
    const Ctx = global.AudioContext || global.webkitAudioContext;
    if (!Ctx) return null;
    try { audioCtx = new Ctx(); } catch (e) { audioCtx = null; }
    return audioCtx;
  }

  function playClickSound(pitchHz, durationSec, gainLevel) {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitchHz || 920, now);
      osc.frequency.exponentialRampToValueAtTime((pitchHz || 920) * 0.35, now + (durationSec || 0.025));
      gain.gain.setValueAtTime(gainLevel || 0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (durationSec || 0.025));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + (durationSec || 0.025) + 0.005);
    } catch (e) {}
  }

  function playProbeTone(logicState) {
    if (logicState === '1') playClickSound(1320, 0.075, 0.06);
    else if (logicState === '0') playClickSound(330, 0.075, 0.06);
    else if (logicState === 'X') playClickSound(185, 0.12, 0.08);
    else playClickSound(620, 0.04, 0.03);
  }

  /* =========================================================================
   * DOM & SVG HELPERS
   * ========================================================================= */

  function el(tag, attrs, text) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'className') node.className = attrs[k];
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, String(attrs[k]));
      });
    }
    return node;
  }

  function formatStateLabel(st) {
    if (st === '1') return 'HIGH (1)';
    if (st === '0') return 'LOW (0)';
    if (st === 'X') return 'CONFLICT (X)';
    return 'FLOAT (Z)';
  }

  function hashString(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return h;
  }

  function resolveWireColor(fromId, toId) {
    if (autoColorPower) {
      if (VCC_SOCKET_IDS.has(fromId) || (toId && VCC_SOCKET_IDS.has(toId))) return VCC_COLOR;
      if (GND_SOCKET_IDS.has(fromId) || (toId && GND_SOCKET_IDS.has(toId))) return GND_COLOR;
    }
    return activeWireColor;
  }

  function describeEndpoint(socketId) {
    const info = global.CircuitEngine.getSocketInfo(socketId);
    if (!info) return socketId;
    if (info.icId && info.zifPin !== null) {
      const pinTxt = info.icPin !== null ? ('Pin ' + info.icPin + ' ' + (info.icPinLabel || '')) : 'N/C';
      return 'Slot ' + info.slot + ' ' + info.icId + ' (' + pinTxt + ' / ' + socketId + ')';
    }
    return info.label + ' (' + socketId + ')';
  }

  function showToast(message, type) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const item = el('div', { className: 'toast-item' + (type ? ' toast-' + type : '') }, message);
    container.appendChild(item);
    setTimeout(function () { if (item.parentNode) item.parentNode.removeChild(item); }, 2600);
  }

  /* =========================================================================
   * 1. HARDWARE DOM HYDRATION (ALL 513 CANONICAL SOCKETS)
   * ========================================================================= */

  function buildSevenSegDigit(container, digitIndex) {
    const svg = svgEl('svg', { class: 'seven-seg-svg', viewBox: '0 0 60 100', 'aria-hidden': 'true' });
    const polygons = {
      a: '12,6 48,6 42,14 18,14', b: '50,9 54,15 51,46 46,49 42,44 45,15',
      c: '46,52 50,55 47,86 41,92 38,85 41,56', d: '10,94 40,94 36,86 16,86',
      e: '10,52 15,56 12,85 6,91 4,85 7,55', f: '14,9 18,15 15,44 10,49 6,46 9,15',
      g: '14,47 44,47 47,50 43,54 13,54 10,50'
    };
    const segMap = {};
    Object.keys(polygons).forEach(function (key) {
      const poly = svgEl('polygon', { class: 'seg seg-' + key, points: polygons[key] });
      svg.appendChild(poly);
      segMap[key] = poly;
    });
    container.innerHTML = '';
    container.appendChild(svg);
    bcdDigitSegments[digitIndex] = segMap;
  }

  function buildBcdPanel() {
    const col1 = document.getElementById('bcd-col-1');
    const col2 = document.getElementById('bcd-col-2');
    const weights = { A: '1', B: '2', C: '4', D: '8' };
    ['A', 'B', 'C', 'D'].forEach(function (bit) {
      const lblText = bit + '(' + weights[bit] + ')';
      const row1 = el('div', { className: 'bcd-pin-row' });
      row1.appendChild(el('button', { type: 'button', className: 'banana-socket sock-black', 'data-socket-id': 'bcd1-' + bit, 'aria-label': 'BCD Digit 1 Input ' + bit + ' weight ' + weights[bit] }));
      row1.appendChild(el('span', { className: 'pin-lbl' }, lblText));
      col1.appendChild(row1);

      const row2 = el('div', { className: 'bcd-pin-row' });
      row2.appendChild(el('button', { type: 'button', className: 'banana-socket sock-black', 'data-socket-id': 'bcd2-' + bit, 'aria-label': 'BCD Digit 2 Input ' + bit + ' weight ' + weights[bit] }));
      row2.appendChild(el('span', { className: 'pin-lbl' }, lblText));
      col2.appendChild(row2);
    });
    buildSevenSegDigit(document.getElementById('bcd-digit-1'), 1);
    buildSevenSegDigit(document.getElementById('bcd-digit-2'), 2);
  }

  function buildOutputsPanel() {
    const grid = document.getElementById('outputs-grid');
    for (let i = 1; i <= 10; i++) {
      const col = el('div', { className: 'output-channel' });
      const led = el('span', { id: 'led-out-' + i, className: 'led led-output', title: 'Output LED ' + i });
      outputLedEls[i] = led;
      const unit = el('div', { className: 'socket-unit' });
      unit.appendChild(el('button', { type: 'button', className: 'banana-socket sock-red', 'data-socket-id': 'out-' + i, 'aria-label': 'Output Indicator Pin ' + i }));
      unit.appendChild(el('span', { className: 'pin-lbl' }, String(i)));
      col.appendChild(led);
      col.appendChild(unit);
      grid.appendChild(col);
    }
  }

  function buildZifBays() {
    const row = document.getElementById('zif-bays-row');
    for (let s = 1; s <= 4; s++) {
      const bay = el('div', { className: 'zif-bay', 'data-slot': String(s) });
      const header = el('div', { className: 'zif-bay-header' });
      header.appendChild(el('span', { className: 'zif-slot-tag' }, 'SLOT ' + s));
      const pwrBadge = el('span', { id: 'zif-pwr-' + s, className: 'zif-power-badge' }, 'EMPTY');
      header.appendChild(pwrBadge);
      bay.appendChild(header);

      const vccRow = el('div', { className: 'zif-bay-vcc-row' });
      vccRow.appendChild(el('span', { className: 'pin-lbl' }, '+5V'));
      vccRow.appendChild(el('button', { type: 'button', className: 'banana-socket sock-red', 'data-socket-id': 'zif-' + s + '-vcc', 'aria-label': 'ZIF Slot ' + s + ' +5V VCC' }));
      bay.appendChild(vccRow);

      const core = el('div', { className: 'zif-bay-core' });
      const leftCol = el('div', { className: 'zif-pin-col zif-pin-col-left' });
      const pinRows = {};
      for (let p = 1; p <= 8; p++) {
        const pinRow = el('div', { className: 'zif-pin-row' });
        pinRow.appendChild(el('button', { type: 'button', className: 'banana-socket sock-blue', 'data-socket-id': 'zif-' + s + '-p' + p, 'aria-label': 'ZIF Slot ' + s + ' Pin ' + p }));
        pinRow.appendChild(el('span', { className: 'zif-pin-num' }, String(p)));
        if (p === 8) pinRow.appendChild(el('span', { className: 'zif-nc-tag' }, 'N/C'));
        leftCol.appendChild(pinRow);
        pinRows[p] = pinRow;
      }

      const well = el('div', {
        id: 'zif-well-' + s, className: 'zif-socket-well', 'data-slot': String(s),
        title: 'Click to insert or hot-swap an IC (preserves wires), or drop an IC from the tray'
      });
      well.appendChild(el('span', { className: 'zif-lever', 'aria-hidden': 'true' }));
      const receptacles = el('div', { className: 'zif-receptacles' });
      for (let r = 0; r < 8; r++) {
        const sRow = el('div', { className: 'zif-slot-row' });
        sRow.appendChild(el('span', { className: 'zif-hole' }));
        sRow.appendChild(el('span', { className: 'zif-hole' }));
        receptacles.appendChild(sRow);
      }
      const emptyPrompt = el('div', { className: 'zif-empty-prompt' });
      emptyPrompt.appendChild(el('span', null, '+ Insert IC'));
      receptacles.appendChild(emptyPrompt);
      const chipMount = el('div', { id: 'zif-chip-mount-' + s });
      receptacles.appendChild(chipMount);
      well.appendChild(receptacles);

      const rightCol = el('div', { className: 'zif-pin-col zif-pin-col-right' });
      for (let p = 16; p >= 9; p--) {
        const pinRow = el('div', { className: 'zif-pin-row' });
        if (p === 9) pinRow.appendChild(el('span', { className: 'zif-nc-tag' }, 'N/C'));
        pinRow.appendChild(el('span', { className: 'zif-pin-num' }, String(p)));
        pinRow.appendChild(el('button', { type: 'button', className: 'banana-socket sock-blue', 'data-socket-id': 'zif-' + s + '-p' + p, 'aria-label': 'ZIF Slot ' + s + ' Pin ' + p }));
        rightCol.appendChild(pinRow);
        pinRows[p] = pinRow;
      }

      core.appendChild(leftCol);
      core.appendChild(well);
      core.appendChild(rightCol);
      bay.appendChild(core);

      const gndRow = el('div', { className: 'zif-bay-gnd-row' });
      gndRow.appendChild(el('span', { className: 'pin-lbl' }, 'GND'));
      gndRow.appendChild(el('button', { type: 'button', className: 'banana-socket sock-black', 'data-socket-id': 'zif-' + s + '-gnd', 'aria-label': 'ZIF Slot ' + s + ' GND' }));
      bay.appendChild(gndRow);
      row.appendChild(bay);

      zifSlotEls[s] = { bay: bay, well: well, chipMount: chipMount, emptyPrompt: emptyPrompt, pwrBadge: pwrBadge, pinRows: pinRows, renderedIcId: null };
      bindZifSlotEvents(s, well);
    }
  }

  function buildLogicInputsPanel() {
    const grid = document.getElementById('inputs-grid');
    for (let i = 1; i <= 10; i++) {
      const col = el('div', { className: 'input-channel' });
      col.appendChild(el('span', { className: 'sw-hl-lbl' }, 'H'));
      const dot = el('span', { id: 'sw-dot-' + i, className: 'sw-state-dot', title: 'Switch ' + i + ' Logic Level' });
      switchDotEls[i] = dot;
      col.appendChild(dot);

      const toggle = el('button', {
        type: 'button', id: 'sw-toggle-' + i, className: 'spdt-toggle',
        role: 'switch', 'aria-checked': 'false', 'aria-label': 'Logic Input Switch ' + i, title: 'Toggle Logic Input ' + i + ' (0 / 1)'
      });
      toggle.appendChild(el('span', { className: 'spdt-nut' }));
      toggle.appendChild(el('span', { className: 'spdt-lever' }));
      toggle.addEventListener('click', (function (idx) {
        return function () {
          const curr = global.CircuitEngine.getState().switches[idx];
          playClickSound(curr ? 640 : 1050, 0.024, 0.085);
          global.CircuitEngine.setSwitch(idx, curr ? 0 : 1);
        };
      })(i));
      switchToggleEls[i] = toggle;
      col.appendChild(toggle);
      col.appendChild(el('span', { className: 'sw-hl-lbl' }, 'L'));
      col.appendChild(el('button', { type: 'button', className: 'banana-socket sock-black', 'data-socket-id': 'in-' + i, 'aria-label': 'Logic Input Pin ' + i }));
      col.appendChild(el('span', { className: 'pin-lbl' }, String(i)));
      grid.appendChild(col);
    }
  }

  function buildBreadboardRail(prefixPos, prefixNeg) {
    const block = el('div', { className: 'bb-rail-block' });
    block.appendChild(el('div', { className: 'bb-rail-stripe pos' }));
    const rowPos = el('div', { className: 'bb-rail-row' });
    rowPos.appendChild(el('span', { className: 'bb-rail-sign pos' }, '+'));
    const holesPos = el('div', { className: 'bb-rail-holes' });
    for (let col = 1; col <= 25; col++) {
      holesPos.appendChild(el('button', { type: 'button', className: 'bb-hole' + (col % 5 === 0 && col < 25 ? ' bb-hole-gap' : ''), 'data-socket-id': prefixPos + col, 'aria-label': 'Breadboard ' + prefixPos + col }));
    }
    rowPos.appendChild(holesPos);
    block.appendChild(rowPos);

    const rowNeg = el('div', { className: 'bb-rail-row' });
    rowNeg.appendChild(el('span', { className: 'bb-rail-sign neg' }, '−'));
    const holesNeg = el('div', { className: 'bb-rail-holes' });
    for (let col = 1; col <= 25; col++) {
      holesNeg.appendChild(el('button', { type: 'button', className: 'bb-hole' + (col % 5 === 0 && col < 25 ? ' bb-hole-gap' : ''), 'data-socket-id': prefixNeg + col, 'aria-label': 'Breadboard ' + prefixNeg + col }));
    }
    rowNeg.appendChild(holesNeg);
    block.appendChild(rowNeg);
    block.appendChild(el('div', { className: 'bb-rail-stripe neg' }));
    return block;
  }

  function buildBreadboardStrips(rows, showColNumbers) {
    const section = el('div', { className: 'bb-strip-section' });
    if (showColNumbers) {
      const nums = el('div', { className: 'bb-col-numbers' });
      nums.appendChild(el('span', null, ''));
      for (let c = 1; c <= 30; c++) nums.appendChild(el('span', null, (c === 1 || c % 5 === 0) ? String(c) : ''));
      section.appendChild(nums);
    }
    rows.forEach(function (r) {
      const rowEl = el('div', { className: 'bb-strip-row' });
      rowEl.appendChild(el('span', { className: 'bb-row-lbl' }, r));
      for (let c = 1; c <= 30; c++) {
        rowEl.appendChild(el('button', { type: 'button', className: 'bb-hole', 'data-socket-id': 'bb-' + r + '-' + c, 'aria-label': 'Breadboard ' + r.toUpperCase() + c }));
      }
      section.appendChild(rowEl);
    });
    return section;
  }

  function buildBreadboard() {
    const body = document.getElementById('breadboard-body');
    body.innerHTML = '';
    body.appendChild(buildBreadboardRail('bb-top-pos-', 'bb-top-neg-'));
    body.appendChild(buildBreadboardStrips(['a', 'b', 'c', 'd', 'e'], true));
    body.appendChild(el('div', { className: 'bb-ravine', 'aria-hidden': 'true' }));
    body.appendChild(buildBreadboardStrips(['f', 'g', 'h', 'i', 'j'], false));
    body.appendChild(buildBreadboardRail('bb-bot-pos-', 'bb-bot-neg-'));
  }

  function buildIcTray() {
    const container = document.getElementById('ic-tray-categories');
    const db = global.IC_DATABASE;
    container.innerHTML = '';
    IC_TRAY_GROUPS.forEach(function (grp) {
      const block = el('div', { className: 'ic-cat-block' });
      block.appendChild(el('div', { className: 'ic-cat-title' }, grp.title));
      const list = el('div', { className: 'ic-card-list' });
      grp.ids.forEach(function (icId) {
        const ic = db[icId];
        if (!ic) return;
        const card = el('div', {
          className: 'ic-tray-card', draggable: 'true', 'data-ic-id': ic.id,
          title: ic.id + ' — ' + ic.name + ' (' + ic.pinsCount + '-pin). Drag onto any ZIF slot to insert/hot-swap, or click to seat.'
        });
        card.appendChild(el('span', { className: 'ic-tray-code' }, ic.id));
        card.appendChild(el('span', { className: 'ic-tray-short' }, ic.shortName));
        card.appendChild(el('span', { className: 'ic-tray-pins' }, ic.pinsCount + 'P'));
        const infoBtn = el('button', { type: 'button', className: 'ic-tray-info-btn', title: 'Inspect ' + ic.id + ' Pinout', 'aria-label': 'Inspect ' + ic.id }, 'i');
        infoBtn.addEventListener('click', function (ev) { ev.stopPropagation(); openPinoutModal(ic.id, null); });
        card.appendChild(infoBtn);

        card.addEventListener('dragstart', function (ev) {
          ev.dataTransfer.setData('text/plain', ic.id);
          ev.dataTransfer.effectAllowed = 'copy';
        });
        card.addEventListener('click', function () {
          const st = global.CircuitEngine.getState();
          let targetSlot = null;
          for (let s = 1; s <= 4; s++) { if (!st.slots[s]) { targetSlot = s; break; } }
          if (targetSlot === null) {
            showToast('All 4 ZIF slots are full. Use ⇄ on a chip or drag onto a slot to hot-swap (preserves wires).', 'warn');
            return;
          }
          global.CircuitEngine.insertIC(targetSlot, ic.id);
          playClickSound(780, 0.03, 0.08);
          showToast('Inserted ' + ic.id + ' (' + ic.shortName + ') into SLOT ' + targetSlot, 'ok');
        });
        list.appendChild(card);
      });
      block.appendChild(list);
      container.appendChild(block);
    });
  }

  function indexAllSockets() {
    const nodes = document.querySelectorAll('[data-socket-id]');
    for (let i = 0; i < nodes.length; i++) socketElementMap[nodes[i].getAttribute('data-socket-id')] = nodes[i];
  }

  /* =========================================================================
   * 2. ZIF BAYS, WIRE-PRESERVING HOT-SWAP (⇄) & SEARCHABLE QUICK-PICKER
   * ========================================================================= */

  function bindZifSlotEvents(slot, well) {
    well.addEventListener('click', function (ev) {
      if (ev.target.closest('.dip-btn')) return;
      ev.stopPropagation();
      openZifPicker(slot);
    });
    well.addEventListener('dragover', function (ev) {
      ev.preventDefault();
      ev.dataTransfer.dropEffect = 'copy';
      well.classList.add('drag-over');
    });
    well.addEventListener('dragleave', function () { well.classList.remove('drag-over'); });
    well.addEventListener('drop', function (ev) {
      ev.preventDefault();
      well.classList.remove('drag-over');
      const icId = ev.dataTransfer.getData('text/plain');
      if (icId && global.IC_DATABASE[icId]) {
        const prevIc = global.CircuitEngine.getState().slots[slot];
        global.CircuitEngine.insertIC(slot, icId);
        playClickSound(780, 0.03, 0.08);
        showToast(prevIc ? ('Hot-swapped SLOT ' + slot + ': ' + prevIc + ' → ' + icId + ' (wires kept)') : ('Seated ' + icId + ' into SLOT ' + slot), 'ok');
        closeZifPicker();
      }
    });
  }

  function icMatchesCategoryFilter(ic, catFilter) {
    if (catFilter === 'all') return true;
    if (catFilter === 'gates') return ic.category === 'Logic Gates';
    if (catFilter === 'msi') return ic.category === 'Arithmetic' || ic.category === 'Decoders' || ic.category === 'Multiplexers';
    if (catFilter === 'seq') return Boolean(ic.isSequential);
    return true;
  }

  function openZifPicker(slot) {
    const popover = document.getElementById('zif-picker-popover');
    const kit = document.getElementById('trainer-kit');
    const well = zifSlotEls[slot] && zifSlotEls[slot].well;
    if (!popover || !kit || !well) return;

    const currentIc = global.CircuitEngine.getState().slots[slot];
    let activeCat = 'all';
    popover.innerHTML = '';

    const header = el('div', { className: 'picker-header' });
    header.appendChild(el('span', null, currentIc ? ('Swap SLOT ' + slot + ' (' + currentIc + ') — Wires Kept') : ('Insert IC into SLOT ' + slot)));
    const closeBtn = el('button', { type: 'button', className: 'picker-close', 'aria-label': 'Close Picker' }, '×');
    closeBtn.addEventListener('click', closeZifPicker);
    header.appendChild(closeBtn);
    popover.appendChild(header);

    const search = el('input', { type: 'text', className: 'picker-search', placeholder: 'Search 22 ICs (7400, 74266, 7485, 7490...)' });
    popover.appendChild(search);

    const catsBar = el('div', { className: 'picker-cats' });
    const catDefs = [
      { key: 'all', label: 'All (22)' }, { key: 'gates', label: 'Gates' },
      { key: 'msi', label: 'MSI' }, { key: 'seq', label: 'Seq' }
    ];
    const catBtns = [];
    catDefs.forEach(function (cd) {
      const b = el('button', { type: 'button', className: 'picker-cat-btn' + (cd.key === 'all' ? ' active' : '') }, cd.label);
      b.addEventListener('click', function () {
        activeCat = cd.key;
        catBtns.forEach(function (x) { x.classList.toggle('active', x === b); });
        renderList(search.value);
      });
      catBtns.push(b);
      catsBar.appendChild(b);
    });
    popover.appendChild(catsBar);

    const list = el('div', { className: 'picker-list' });
    popover.appendChild(list);

    function renderList(filterText) {
      const q = (filterText || '').trim().toLowerCase();
      list.innerHTML = '';
      Object.keys(global.IC_DATABASE).forEach(function (icId) {
        const ic = global.IC_DATABASE[icId];
        if (!icMatchesCategoryFilter(ic, activeCat)) return;
        const hay = (ic.id + ' ' + ic.name + ' ' + ic.shortName + ' ' + ic.category).toLowerCase();
        if (q && hay.indexOf(q) === -1) return;

        const item = el('button', { type: 'button', className: 'picker-item' });
        const left = el('span', { className: 'picker-item-left' });
        left.appendChild(el('span', { className: 'picker-ic-id' }, ic.id));
        left.appendChild(el('span', { className: 'picker-ic-name' }, ic.shortName + (ic.id === currentIc ? ' (Current)' : '')));
        item.appendChild(left);
        item.appendChild(el('span', { className: 'picker-ic-pins' }, ic.pinsCount + 'P'));
        item.addEventListener('click', function () {
          global.CircuitEngine.insertIC(slot, ic.id);
          playClickSound(780, 0.03, 0.08);
          showToast(currentIc ? ('Hot-swapped SLOT ' + slot + ' to ' + ic.id + ' (all wires preserved)') : ('Seated ' + ic.id + ' into SLOT ' + slot), 'ok');
          closeZifPicker();
        });
        list.appendChild(item);
      });
    }

    search.addEventListener('input', function () { renderList(search.value); });
    renderList('');
    popover.classList.remove('hidden');

    const kitRect = kit.getBoundingClientRect();
    const wellRect = well.getBoundingClientRect();
    let leftPx = wellRect.left - kitRect.left - 42;
    let topPx = wellRect.top - kitRect.top + 8;
    if (leftPx + 276 > kitRect.width) leftPx = kitRect.width - 280;
    if (leftPx < 8) leftPx = 8;
    popover.style.left = leftPx + 'px';
    popover.style.top = topPx + 'px';
    setTimeout(function () { search.focus(); }, 0);
  }

  function closeZifPicker() {
    const popover = document.getElementById('zif-picker-popover');
    if (popover) popover.classList.add('hidden');
  }

  function renderSeatedIC(slot, state) {
    const entry = zifSlotEls[slot];
    const icId = state.slots[slot];
    const isPowered = Boolean(state.icPowerStatus[slot]);

    if (!icId) {
      entry.pwrBadge.textContent = 'EMPTY';
      entry.pwrBadge.className = 'zif-power-badge';
    } else if (!state.powerOn) {
      entry.pwrBadge.textContent = 'PWR OFF';
      entry.pwrBadge.className = 'zif-power-badge';
    } else if (isPowered) {
      entry.pwrBadge.textContent = 'PWR OK';
      entry.pwrBadge.className = 'zif-power-badge pwr-ok';
    } else {
      entry.pwrBadge.textContent = 'NO VCC/GND';
      entry.pwrBadge.className = 'zif-power-badge pwr-warn';
    }

    const ic = icId ? global.IC_DATABASE[icId] : null;
    const is14Pin = Boolean(ic && ic.pinsCount === 14);
    entry.pinRows[8].classList.toggle('nc-dimmed', is14Pin);
    entry.pinRows[9].classList.toggle('nc-dimmed', is14Pin);

    if (entry.renderedIcId !== icId) {
      entry.renderedIcId = icId;
      entry.chipMount.innerHTML = '';
      entry.emptyPrompt.classList.toggle('hidden', Boolean(ic));

      if (ic) {
        const tiCode = 'SN74LS' + ic.id.replace(/^74/, '') + 'N';
        const chip = el('div', { className: 'dip-chip' + (is14Pin ? ' dip-14' : ''), title: tiCode + ' (' + ic.id + ') — ' + ic.name });
        chip.appendChild(el('span', { className: 'dip-notch', 'aria-hidden': 'true' }));

        const half = ic.pinsCount / 2;
        const leftLegs = el('div', { className: 'dip-legs-col dip-legs-left' });
        for (let p = 1; p <= half; p++) {
          const leg = el('span', { className: 'dip-leg' });
          leg.appendChild(el('span', { className: 'dip-ic-pin-num' }, String(p)));
          leftLegs.appendChild(leg);
        }
        const rightLegs = el('div', { className: 'dip-legs-col dip-legs-right' });
        for (let p = ic.pinsCount; p >= half + 1; p--) {
          const leg = el('span', { className: 'dip-leg' });
          leg.appendChild(el('span', { className: 'dip-ic-pin-num' }, String(p)));
          rightLegs.appendChild(leg);
        }
        chip.appendChild(leftLegs);
        chip.appendChild(rightLegs);

        const marking = el('div', { className: 'dip-marking' });
        marking.appendChild(el('span', { className: 'dip-code' }, tiCode));
        marking.appendChild(el('span', { className: 'dip-sub' }, ic.shortName));
        marking.appendChild(el('span', { className: 'dip-pwr-dot', id: 'dip-dot-' + slot }));
        chip.appendChild(marking);

        const actions = el('div', { className: 'dip-actions' });
        const infoBtn = el('button', { type: 'button', className: 'dip-btn dip-btn-info', title: 'View ' + ic.id + ' Pinout & Truth Table', 'aria-label': 'Info for ' + ic.id }, 'i');
        infoBtn.addEventListener('click', function (ev) { ev.stopPropagation(); openPinoutModal(ic.id, slot); });

        const swapBtn = el('button', { type: 'button', className: 'dip-btn dip-btn-swap', title: 'Hot-Swap IC in SLOT ' + slot + ' (preserves all wires)', 'aria-label': 'Swap IC in Slot ' + slot }, '⇄');
        swapBtn.addEventListener('click', function (ev) { ev.stopPropagation(); openZifPicker(slot); });

        const ejectBtn = el('button', { type: 'button', className: 'dip-btn dip-btn-eject', title: 'Eject ' + ic.id + ' from SLOT ' + slot + ' (preserves wires)', 'aria-label': 'Eject ' + ic.id }, '×');
        ejectBtn.addEventListener('click', function (ev) { ev.stopPropagation(); global.CircuitEngine.removeIC(slot); playClickSound(460, 0.03, 0.07); });

        actions.appendChild(infoBtn);
        actions.appendChild(swapBtn);
        actions.appendChild(ejectBtn);
        chip.appendChild(actions);
        entry.chipMount.appendChild(chip);
      }
    }

    const dot = document.getElementById('dip-dot-' + slot);
    if (dot) dot.className = 'dip-pwr-dot' + (!state.powerOn ? '' : (isPowered ? ' ok' : ' warn'));
  }

  /* =========================================================================
   * 3. LIVE PER-SLOT POWER STATUS BAR & AUTO-GENERATED WIRING LOG
   * ========================================================================= */

  function buildSlotStatusBar() {
    const itemsEl = document.getElementById('slot-status-items');
    if (!itemsEl) return;
    itemsEl.innerHTML = '';
    for (let s = 1; s <= 4; s++) {
      const pill = el('button', {
        type: 'button',
        className: 'slot-status-pill',
        title: 'Click to insert an IC into SLOT ' + s
      });
      const dot = el('span', { className: 'sp-dot' });
      const tag = el('span', { className: 'sp-tag' }, 'S' + s);
      const icSpan = el('span', { className: 'sp-ic' }, '—');
      const stateSpan = el('span', { className: 'sp-state' }, 'EMPTY');
      pill.appendChild(dot);
      pill.appendChild(tag);
      pill.appendChild(icSpan);
      pill.appendChild(stateSpan);
      pill.addEventListener('click', (function (slotNum) {
        return function (ev) { ev.stopPropagation(); openZifPicker(slotNum); };
      })(s));
      itemsEl.appendChild(pill);
      slotStatusPillEls[s] = { pill: pill, icSpan: icSpan, stateSpan: stateSpan, sig: '' };
    }
  }

  function renderSlotStatusBar(state) {
    for (let s = 1; s <= 4; s++) {
      const entry = slotStatusPillEls[s];
      if (!entry) continue;
      const icId = state.slots[s];
      const powered = Boolean(state.icPowerStatus[s]);
      let stClass = '', stText = 'EMPTY';
      if (icId) {
        if (!state.powerOn) { stText = 'OFF'; }
        else if (powered) { stClass = ' st-ok'; stText = 'PWR OK'; }
        else { stClass = ' st-warn'; stText = 'NO VCC/GND'; }
      }
      const sig = (icId || '') + '|' + stClass + '|' + stText;
      if (entry.sig !== sig) {
        entry.sig = sig;
        entry.pill.className = 'slot-status-pill' + stClass;
        entry.pill.title = icId ? ('Click to hot-swap SLOT ' + s + ' (' + icId + ')') : ('Click to insert an IC into SLOT ' + s);
        entry.icSpan.textContent = icId || '—';
        entry.stateSpan.textContent = stText;
      }
    }
    const wCount = document.getElementById('status-wire-count');
    if (wCount) {
      const wTxt = 'Wires: ' + state.wires.length;
      if (wCount.textContent !== wTxt) wCount.textContent = wTxt;
    }
    const bPwr = document.getElementById('status-board-pwr');
    if (bPwr) {
      const pTxt = state.powerOn ? 'Board: ON (+5V)' : 'Board: OFF';
      const pCls = 'status-meta-pill ' + (state.powerOn ? 'pwr-on' : 'pwr-off');
      if (bPwr.textContent !== pTxt) bPwr.textContent = pTxt;
      if (bPwr.className !== pCls) bPwr.className = pCls;
    }
  }

  function renderWiringLog(state, forceRebuild) {
    const list = document.getElementById('wiring-log-list');
    const summary = document.getElementById('wiring-log-summary');
    const drawer = document.getElementById('wiring-log-drawer');
    if (!list || !summary) return;
    const sumTxt = state.wires.length + (state.wires.length === 1 ? ' active connection' : ' active connections');
    if (summary.textContent !== sumTxt) summary.textContent = sumTxt;

    if (drawer && drawer.classList.contains('collapsed') && !forceRebuild) {
      lastWiringLogSig = '';
      return;
    }

    const structSig = [state.slots[1], state.slots[2], state.slots[3], state.slots[4]].join(',') +
      '::' + state.wires.map(function (w) { return w.id + ':' + w.from + ':' + w.to + ':' + w.color; }).join('|');

    if (structSig !== lastWiringLogSig || forceRebuild) {
      lastWiringLogSig = structSig;
      list.innerHTML = '';

      if (state.wires.length === 0) {
        list.appendChild(el('li', { className: 'wiring-log-empty' }, 'No patch cords connected yet. Left-click any two sockets to add/short a wire; right-click a wire to remove it.'));
        return;
      }

      state.wires.forEach(function (w) {
        const val = state.nodeStates[w.from] || 'Z';
        const li = el('li', { className: 'wlog-item', 'data-wlog-id': w.id });
        const main = el('div', { className: 'wlog-main' });
        const sw = el('span', { className: 'wlog-swatch' });
        sw.style.background = w.color;
        const descTxt = describeEndpoint(w.from) + ' → ' + describeEndpoint(w.to);
        const txt = el('span', { className: 'wlog-text', title: descTxt }, descTxt);
        main.appendChild(sw);
        main.appendChild(txt);

        const btns = el('div', { className: 'wlog-btns' });
        btns.appendChild(el('span', { className: 'wlog-state st-' + val, 'data-wlog-state': w.from }, val));
        const locBtn = el('button', { type: 'button', className: 'wlog-btn', title: 'Locate endpoints on board' }, 'Locate');
        locBtn.addEventListener('click', function () { highlightSockets([w.from, w.to], 3000); });
        const delBtn = el('button', { type: 'button', className: 'wlog-btn wlog-btn-del', title: 'Remove this wire' }, '×');
        delBtn.addEventListener('click', function () { global.CircuitEngine.removeWire(w.id); playClickSound(420, 0.025, 0.06); });

        btns.appendChild(locBtn);
        btns.appendChild(delBtn);
        li.appendChild(main);
        li.appendChild(btns);
        list.appendChild(li);
      });
      return;
    }

    const badges = list.querySelectorAll('[data-wlog-state]');
    for (let i = 0; i < badges.length; i++) {
      const fromId = badges[i].getAttribute('data-wlog-state');
      const val = state.nodeStates[fromId] || 'Z';
      const cls = 'wlog-state st-' + val;
      if (badges[i].textContent !== val) badges[i].textContent = val;
      if (badges[i].className !== cls) badges[i].className = cls;
    }
  }

  function copyWiringLogToClipboard() {
    const st = global.CircuitEngine.getState();
    const lines = ['DDCO Digital IC Trainer — Wiring Procedure', '=========================================='];
    for (let s = 1; s <= 4; s++) {
      if (st.slots[s]) lines.push('SLOT ' + s + ': ' + st.slots[s] + ' (' + global.IC_DATABASE[st.slots[s]].name + ')');
    }
    lines.push('');
    st.wires.forEach(function (w, idx) {
      lines.push((idx + 1) + '. Connect ' + describeEndpoint(w.from) + '  -->  ' + describeEndpoint(w.to));
    });
    const text = lines.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { showToast('Copied wiring procedure to clipboard.', 'ok'); }).catch(function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const ta = el('textarea', { style: 'position:fixed;opacity:0' });
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast('Copied wiring procedure to clipboard.', 'ok'); } catch (e) { showToast('Copy failed.', 'warn'); }
    document.body.removeChild(ta);
  }

  /* =========================================================================
   * 4. PINOUT INSPECTOR DELEGATION (#pinout-modal-root)
   * ========================================================================= */

  function openPinoutModal(icId, slot) {
    const ic = global.IC_DATABASE[String(icId)];
    const root = document.getElementById('pinout-modal-root');
    if (!ic || !root) return;
    if (pinoutCallbacks.length > 0) {
      for (let i = 0; i < pinoutCallbacks.length; i++) pinoutCallbacks[i](ic.id, slot || null);
      return;
    }
    activeModalIc = ic.id;
    activeModalSlot = slot || null;
    root.innerHTML = '';
    const backdrop = el('div', { className: 'pinout-backdrop' });
    backdrop.addEventListener('click', function (ev) { if (ev.target === backdrop) closePinoutModal(); });
    const modal = el('div', { className: 'pinout-modal', role: 'dialog', 'aria-modal': 'true' });
    const header = el('div', { className: 'pinout-modal-header' });
    header.appendChild(el('h2', { className: 'pinout-modal-title' }, 'SN74LS' + ic.id.replace(/^74/, '') + 'N — ' + ic.name));
    const closeBtn = el('button', { type: 'button', className: 'pinout-close-btn' }, '×');
    closeBtn.addEventListener('click', closePinoutModal);
    header.appendChild(closeBtn);
    modal.appendChild(header);
    const body = el('div', { className: 'pinout-modal-body' });
    body.appendChild(el('p', { className: 'pinout-desc' }, ic.description));
    body.appendChild(el('div', { className: 'pinout-truth' }, ic.truthSummary));
    modal.appendChild(body);
    backdrop.appendChild(modal);
    root.appendChild(backdrop);
  }

  function closePinoutModal() {
    const root = document.getElementById('pinout-modal-root');
    if (root) root.innerHTML = '';
    activeModalIc = null;
    activeModalSlot = null;
  }

  /* =========================================================================
   * 5. INTERACTIVE SVG PATCH-CORD ENGINE + LIVE SIGNAL FLOW OVERLAY
   * ========================================================================= */

  function invalidateSocketCache() {
    socketCenterCache = null;
    wireGeometryDirty = true;
  }

  function ensureSocketCache() {
    if (socketCenterCache) return socketCenterCache;
    const kit = document.getElementById('trainer-kit');
    if (!kit) return Object.create(null);
    const kitRect = kit.getBoundingClientRect();
    cachedKitSize = { width: kitRect.width, height: kitRect.height };
    const map = Object.create(null);
    const keys = Object.keys(socketElementMap);
    for (let i = 0; i < keys.length; i++) {
      const sid = keys[i];
      const sockEl = socketElementMap[sid];
      const rect = sockEl.getBoundingClientRect();
      const isBb = sid.indexOf('bb-') === 0;
      map[sid] = {
        x: (rect.left - kitRect.left) + (rect.width / 2),
        y: (rect.top - kitRect.top) + (rect.height / 2),
        isBb: isBb,
        snapRadius: isBb ? 5.6 : 14.5
      };
    }
    socketCenterCache = map;
    wireGeometryDirty = true;
    return map;
  }

  function getKitRelativePoint(clientX, clientY) {
    const rect = document.getElementById('trainer-kit').getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  function getSocketCenter(socketId) {
    const cache = ensureSocketCache();
    return cache[socketId] || null;
  }

  /**
   * Resolves a socket under (clientX, clientY), piercing through SVG wires/plugs
   * and snapping within a tight magnetic halo so shorting/stacking wires on
   * already-wired pins or breadboard holes is always effortless.
   */
  function resolveSocketAtPoint(clientX, clientY, target) {
    if (target && target.closest) {
      const direct = target.closest('[data-socket-id]');
      if (direct) return direct.getAttribute('data-socket-id');
    }
    if (typeof document.elementsFromPoint === 'function') {
      const els = document.elementsFromPoint(clientX, clientY);
      for (let i = 0; i < els.length; i++) {
        const node = els[i];
        if (node.getAttribute && node.hasAttribute && node.hasAttribute('data-socket-id')) {
          return node.getAttribute('data-socket-id');
        }
        if (node.closest) {
          const found = node.closest('[data-socket-id]');
          if (found) return found.getAttribute('data-socket-id');
        }
      }
    }
    const kit = document.getElementById('trainer-kit');
    if (!kit) return null;
    const kitRect = kit.getBoundingClientRect();
    if (clientX < kitRect.left || clientX > kitRect.right || clientY < kitRect.top || clientY > kitRect.bottom) {
      return null;
    }
    const kx = clientX - kitRect.left;
    const ky = clientY - kitRect.top;
    const cache = ensureSocketCache();
    const keys = Object.keys(cache);
    let bestId = null;
    let bestDistSq = Infinity;
    for (let i = 0; i < keys.length; i++) {
      const sid = keys[i];
      const entry = cache[sid];
      const dx = kx - entry.x;
      const dy = ky - entry.y;
      if (Math.abs(dx) > entry.snapRadius || Math.abs(dy) > entry.snapRadius) continue;
      const dSq = dx * dx + dy * dy;
      if (dSq <= entry.snapRadius * entry.snapRadius && dSq < bestDistSq) {
        bestDistSq = dSq;
        bestId = sid;
      }
    }
    return bestId;
  }

  function setSnapTargetSocket(socketId) {
    const nextId = (pendingFromId && socketId && socketId !== pendingFromId) ? socketId : null;
    if (snapTargetSocketId === nextId) return;
    if (snapTargetSocketId && socketElementMap[snapTargetSocketId]) {
      socketElementMap[snapTargetSocketId].classList.remove('wire-snap-target');
    }
    snapTargetSocketId = nextId;
    if (snapTargetSocketId && socketElementMap[snapTargetSocketId]) {
      socketElementMap[snapTargetSocketId].classList.add('wire-snap-target');
    }
  }

  function updateWireHoverHighlight() {
    const activeWire = (!pendingFromId && !hoveredSocketId) ? hoveredWireId : null;
    const ids = Object.keys(wireDomMap);
    for (let i = 0; i < ids.length; i++) {
      wireDomMap[ids[i]].groupEl.classList.toggle('wire-hovered', ids[i] === activeWire);
    }
  }

  function buildWirePathD(p1, p2, seedStr) {
    const dx = p2.x - p1.x, dy = p2.y - p1.y, dist = Math.hypot(dx, dy);
    const h = seedStr ? ((hashString(seedStr) % 15) - 7) : 0;
    const sag = Math.min(135, Math.max(22, dist * 0.26 + Math.abs(dx) * 0.08)) + h * 1.4;
    if (Math.abs(dx) < 28 && Math.abs(dy) > 40) {
      const bow = (h >= 0 ? 1 : -1) * Math.min(54, Math.max(24, Math.abs(dy) * 0.22));
      return 'M ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) + ' C ' + (p1.x + bow).toFixed(1) + ' ' + (p1.y + dy * 0.35 + 16).toFixed(1) + ', ' + (p2.x + bow).toFixed(1) + ' ' + (p2.y - dy * 0.2 + 16).toFixed(1) + ', ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1);
    }
    return 'M ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) + ' C ' + (p1.x + dx * 0.24 + h * 0.8).toFixed(1) + ' ' + (p1.y + sag).toFixed(1) + ', ' + (p1.x + dx * 0.76 + h * 0.8).toFixed(1) + ' ' + (p2.y + sag).toFixed(1) + ', ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1);
  }

  function scheduleWireRender() {
    invalidateSocketCache();
    if (wireRenderRaf !== null) return;
    wireRenderRaf = requestAnimationFrame(function () {
      wireRenderRaf = null;
      renderWires(lastState || global.CircuitEngine.getState());
    });
  }

  function updateSocketSignalFlowClasses(state) {
    const active = signalFlowActive && state.powerOn;
    const keys = Object.keys(socketElementMap);
    for (let i = 0; i < keys.length; i++) {
      const sid = keys[i];
      const node = socketElementMap[sid];
      const val = active ? (state.nodeStates[sid] || 'Z') : '';
      node.classList.toggle('sock-sig-1', val === '1');
      node.classList.toggle('sock-sig-0', val === '0');
      node.classList.toggle('sock-sig-X', val === 'X');
      node.classList.remove('sock-sig-Z');
    }
  }

  function removeWireWithFeedback(wireId) {
    if (!wireId) return false;
    if (hoveredWireId === wireId) hoveredWireId = null;
    const ok = global.CircuitEngine.removeWire(wireId);
    if (ok) {
      hideTooltip();
      playClickSound(420, 0.025, 0.06);
    }
    return ok;
  }

  function createWireDomEntry(wire) {
    const shadowPath = svgEl('path', { class: 'wire-shadow', transform: 'translate(0, 4)' });
    const g = svgEl('g', { class: 'wire-group sig-Z', 'data-wire-id': wire.id });
    const bodyPath = svgEl('path', { class: 'wire-body', stroke: wire.color });
    const sheenPath = svgEl('path', { class: 'wire-sheen' });

    const r1 = wire.from.indexOf('bb-') === 0 ? 4.2 : 6.2;
    const r2 = wire.to.indexOf('bb-') === 0 ? 4.2 : 6.2;
    const cap1Outer = svgEl('circle', { class: 'wire-cap-outer', r: r1, fill: wire.color });
    const cap1Inner = svgEl('circle', { class: 'wire-cap-inner', r: (r1 * 0.36).toFixed(1) });
    const cap2Outer = svgEl('circle', { class: 'wire-cap-outer', r: r2, fill: wire.color });
    const cap2Inner = svgEl('circle', { class: 'wire-cap-inner', r: (r2 * 0.36).toFixed(1) });
    const hitPath = svgEl('path', { class: 'wire-hit' });

    // Right-click ONLY removes wire (left-click never deletes wires, allowing easy wire shorting/stacking)
    hitPath.addEventListener('contextmenu', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (pendingFromId) {
        cancelPendingWire();
        return;
      }
      removeWireWithFeedback(wire.id);
    });
    hitPath.addEventListener('mouseenter', function (ev) {
      hoveredWireId = wire.id;
      updateWireHoverHighlight();
      if (!hoveredSocketId && !pendingFromId) {
        showWireTooltip(wire, ev.clientX, ev.clientY);
      }
    });
    hitPath.addEventListener('mousemove', function (ev) {
      if (!hoveredSocketId && !pendingFromId && hoveredWireId === wire.id) {
        showWireTooltip(wire, ev.clientX, ev.clientY);
      }
    });
    hitPath.addEventListener('mouseleave', function () {
      if (hoveredWireId === wire.id) hoveredWireId = null;
      updateWireHoverHighlight();
      if (!hoveredSocketId) hideTooltip();
    });

    g.appendChild(bodyPath);
    g.appendChild(sheenPath);
    g.appendChild(cap1Outer);
    g.appendChild(cap1Inner);
    g.appendChild(cap2Outer);
    g.appendChild(cap2Inner);
    g.appendChild(hitPath);

    return {
      id: wire.id,
      from: wire.from,
      to: wire.to,
      color: wire.color,
      shadowPath: shadowPath,
      groupEl: g,
      bodyPath: bodyPath,
      sheenPath: sheenPath,
      hitPath: hitPath,
      cap1Outer: cap1Outer,
      cap1Inner: cap1Inner,
      cap2Outer: cap2Outer,
      cap2Inner: cap2Inner,
      hasGeometry: false,
      lastClass: ''
    };
  }

  function updateWireDomGeometry(entry) {
    const p1 = getSocketCenter(entry.from);
    const p2 = getSocketCenter(entry.to);
    if (!p1 || !p2) return;
    const d = buildWirePathD(p1, p2, entry.id);
    entry.shadowPath.setAttribute('d', d);
    entry.bodyPath.setAttribute('d', d);
    entry.sheenPath.setAttribute('d', d);
    entry.hitPath.setAttribute('d', d);
    const x1 = p1.x.toFixed(1), y1 = p1.y.toFixed(1);
    const x2 = p2.x.toFixed(1), y2 = p2.y.toFixed(1);
    entry.cap1Outer.setAttribute('cx', x1); entry.cap1Outer.setAttribute('cy', y1);
    entry.cap1Inner.setAttribute('cx', x1); entry.cap1Inner.setAttribute('cy', y1);
    entry.cap2Outer.setAttribute('cx', x2); entry.cap2Outer.setAttribute('cy', y2);
    entry.cap2Inner.setAttribute('cx', x2); entry.cap2Inner.setAttribute('cy', y2);
    entry.hasGeometry = true;
  }

  function renderWires(state) {
    if (!state) return;
    const svg = document.getElementById('wire-layer');
    const shadowsGroup = document.getElementById('wire-shadows');
    const cablesGroup = document.getElementById('wire-cables');
    const kit = document.getElementById('trainer-kit');
    if (!svg || !shadowsGroup || !cablesGroup || !kit) return;

    ensureSocketCache();
    const vb = '0 0 ' + cachedKitSize.width + ' ' + cachedKitSize.height;
    if (svg.getAttribute('viewBox') !== vb) svg.setAttribute('viewBox', vb);

    const shortWireIds = new Set();
    state.shortCircuits.forEach(function (sc) { sc.wireIds.forEach(function (wid) { shortWireIds.add(wid); }); });

    const socketCounts = Object.create(null);
    const activeIds = new Set();
    for (let i = 0; i < state.wires.length; i++) {
      const w = state.wires[i];
      activeIds.add(w.id);
      socketCounts[w.from] = (socketCounts[w.from] || 0) + 1;
      socketCounts[w.to] = (socketCounts[w.to] || 0) + 1;
    }

    // Remove deleted wire DOM nodes
    const existingIds = Object.keys(wireDomMap);
    for (let i = 0; i < existingIds.length; i++) {
      const wid = existingIds[i];
      if (!activeIds.has(wid)) {
        const dead = wireDomMap[wid];
        if (dead.shadowPath.parentNode) dead.shadowPath.parentNode.removeChild(dead.shadowPath);
        if (dead.groupEl.parentNode) dead.groupEl.parentNode.removeChild(dead.groupEl);
        delete wireDomMap[wid];
        if (hoveredWireId === wid) hoveredWireId = null;
      }
    }

    const sockKeys = Object.keys(socketElementMap);
    for (let i = 0; i < sockKeys.length; i++) {
      const sid = sockKeys[i];
      const node = socketElementMap[sid];
      const count = socketCounts[sid] || 0;
      if (count > 1) {
        const cStr = String(count);
        if (node.getAttribute('data-wire-count') !== cStr) node.setAttribute('data-wire-count', cStr);
        node.classList.add('stacked');
      } else if (node.classList.contains('stacked')) {
        node.removeAttribute('data-wire-count');
        node.classList.remove('stacked');
      }
    }

    updateSocketSignalFlowClasses(state);

    for (let i = 0; i < state.wires.length; i++) {
      const wire = state.wires[i];
      let entry = wireDomMap[wire.id];
      if (!entry) {
        entry = createWireDomEntry(wire);
        wireDomMap[wire.id] = entry;
        shadowsGroup.appendChild(entry.shadowPath);
        cablesGroup.appendChild(entry.groupEl);
      }
      if (!entry.hasGeometry || wireGeometryDirty) {
        updateWireDomGeometry(entry);
      }
      const isShort = shortWireIds.has(wire.id);
      const netVal = state.nodeStates[wire.from] || 'Z';
      const isHov = (!pendingFromId && !hoveredSocketId && hoveredWireId === wire.id);
      const cls = 'wire-group sig-' + netVal + (isShort ? ' wire-short' : '') + (isHov ? ' wire-hovered' : '');
      if (entry.lastClass !== cls) {
        entry.lastClass = cls;
        entry.groupEl.setAttribute('class', cls);
      }
    }

    wireGeometryDirty = false;
    renderWirePreview();
  }

  function renderWirePreview() {
    const previewGroup = document.getElementById('wire-preview-group');
    if (!previewGroup) return;
    previewGroup.innerHTML = '';
    if (!pendingFromId) return;
    const p1 = getSocketCenter(pendingFromId);
    if (!p1) return;
    const snapCenter = (snapTargetSocketId && snapTargetSocketId !== pendingFromId) ? getSocketCenter(snapTargetSocketId) : null;
    const p2 = snapCenter || previewPointer;
    const color = resolveWireColor(pendingFromId, snapTargetSocketId || hoveredSocketId);
    previewGroup.appendChild(svgEl('path', { class: 'wire-preview', d: buildWirePathD(p1, p2, 'preview'), stroke: color }));
    previewGroup.appendChild(svgEl('circle', { class: 'wire-cap-outer', cx: p1.x.toFixed(1), cy: p1.y.toFixed(1), r: pendingFromId.indexOf('bb-') === 0 ? 4.5 : 6.5, fill: color }));
    if (snapCenter) {
      previewGroup.appendChild(svgEl('circle', { class: 'wire-cap-outer', cx: snapCenter.x.toFixed(1), cy: snapCenter.y.toFixed(1), r: snapTargetSocketId.indexOf('bb-') === 0 ? 4.5 : 6.5, fill: color }));
    }
  }

  function setPendingWireOrigin(socketId) {
    const kit = document.getElementById('trainer-kit');
    pendingFromId = socketId;
    if (socketId && socketElementMap[socketId]) socketElementMap[socketId].classList.add('wire-origin');
    if (kit) kit.classList.toggle('wiring-active', Boolean(socketId));
    updateWireHoverHighlight();
  }

  function cancelPendingWire() {
    if (pendingFromId && socketElementMap[pendingFromId]) socketElementMap[pendingFromId].classList.remove('wire-origin');
    pendingFromId = null;
    setSnapTargetSocket(null);
    const kit = document.getElementById('trainer-kit');
    if (kit) kit.classList.remove('wiring-active');
    updateWireHoverHighlight();
    renderWirePreview();
  }

  /* =========================================================================
   * 6. LIVE TOOLTIPS, NET HIGHLIGHT & BOARD POINTER EVENTS
   * ========================================================================= */

  function positionTooltip(clientX, clientY) {
    const tt = document.getElementById('floating-tooltip');
    if (!tt) return;
    const pad = 14;
    let left = clientX + pad, top = clientY + pad;
    const rect = tt.getBoundingClientRect();
    if (left + rect.width > global.innerWidth - 10) left = clientX - rect.width - pad;
    if (top + rect.height > global.innerHeight - 10) top = clientY - rect.height - pad;
    tt.style.left = Math.max(8, left) + 'px';
    tt.style.top = Math.max(8, top) + 'px';
  }

  function showWireTooltip(wire, clientX, clientY) {
    const tt = document.getElementById('floating-tooltip');
    if (!tt) return;
    const st = lastState || global.CircuitEngine.getState();
    const val = st.nodeStates[wire.from] || 'Z';
    const netId = st.netIds[wire.from] || '';
    const key = 'w|' + wire.id + '|' + val + '|' + netId;
    if (lastTooltipKey !== key) {
      lastTooltipKey = key;
      tt.innerHTML = '';
      const line1 = el('div', { className: 'tt-line' });
      line1.appendChild(el('strong', null, 'Wire: ' + wire.from + ' → ' + wire.to));
      line1.appendChild(el('span', { className: 'tt-state st-' + val }, formatStateLabel(val)));
      tt.appendChild(line1);
      tt.appendChild(el('div', { className: 'tt-sub' }, netId + ' · Right-Click to remove'));
    }
    tt.classList.remove('hidden');
    positionTooltip(clientX, clientY);
  }

  function showSocketTooltip(socketId, clientX, clientY) {
    const tt = document.getElementById('floating-tooltip');
    if (!tt) return;
    const info = global.CircuitEngine.getSocketInfo(socketId);
    if (!info) return;
    const hint = logicProbeActive
      ? ' · Logic Probe Active'
      : (pendingFromId
        ? (pendingFromId === socketId ? ' · Click to cancel wire' : ' · Left-Click to connect / short here')
        : ' · Left-Click to add / short wire');
    const key = 's|' + socketId + '|' + info.state + '|' + (info.netId || '') + '|' + (info.icId || '') + '|' + hint;
    if (lastTooltipKey !== key) {
      lastTooltipKey = key;
      tt.innerHTML = '';
      const line1 = el('div', { className: 'tt-line' });
      const title = info.icId ? (info.icId + ' Pin ' + (info.icPin !== null ? info.icPin : 'N/C') + ' (' + (info.icPinLabel || 'N/C') + ')') : info.label;
      line1.appendChild(el('strong', null, title));
      line1.appendChild(el('span', { className: 'tt-state st-' + info.state }, formatStateLabel(info.state)));
      tt.appendChild(line1);
      tt.appendChild(el('div', { className: 'tt-sub' }, info.socketId + ' · ' + (info.netId || '') + hint));
    }
    tt.classList.remove('hidden');
    positionTooltip(clientX, clientY);
  }

  function hideTooltip() {
    const tt = document.getElementById('floating-tooltip');
    if (tt) tt.classList.add('hidden');
    lastTooltipKey = '';
  }

  function clearNetHighlight() {
    const els = document.querySelectorAll('.net-highlight');
    for (let i = 0; i < els.length; i++) els[i].classList.remove('net-highlight');
  }

  function highlightNetForSocket(socketId) {
    clearNetHighlight();
    if (!socketId || !lastState) return;
    const targetNet = lastState.netIds[socketId];
    if (!targetNet) return;
    Object.keys(lastState.netIds).forEach(function (sid) {
      if (lastState.netIds[sid] === targetNet && socketElementMap[sid]) socketElementMap[sid].classList.add('net-highlight');
    });
  }

  function bindBoardEvents() {
    const kit = document.getElementById('trainer-kit');

    kit.addEventListener('click', function (ev) {
      if (ev.target.closest('#zif-picker-popover') || ev.target.closest('.zif-socket-well') ||
          ev.target.closest('.spdt-toggle') || ev.target.closest('.mono-push-btn') ||
          ev.target.closest('.mini-pill-btn')) {
        return;
      }
      const socketId = resolveSocketAtPoint(ev.clientX, ev.clientY, ev.target);
      if (!socketId) {
        closeZifPicker();
        return;
      }
      ev.stopPropagation();
      closeZifPicker();

      if (logicProbeActive) {
        const info = global.CircuitEngine.getSocketInfo(socketId);
        if (info) { highlightNetForSocket(socketId); showSocketTooltip(socketId, ev.clientX, ev.clientY); playProbeTone(info.state); }
        return;
      }

      if (!pendingFromId) {
        setPendingWireOrigin(socketId);
        previewPointer = getKitRelativePoint(ev.clientX, ev.clientY);
        renderWirePreview();
        playClickSound(860, 0.018, 0.055);
      } else if (pendingFromId === socketId) {
        cancelPendingWire();
      } else {
        const fromId = pendingFromId;
        const color = resolveWireColor(fromId, socketId);
        cancelPendingWire();
        const wireId = global.CircuitEngine.addWire(fromId, socketId, color);
        if (wireId) playClickSound(1140, 0.025, 0.07);
        else showToast('Wire between ' + fromId + ' and ' + socketId + ' already exists.', 'warn');
      }
    });

    function processPointerMove() {
      pointerMoveRaf = null;
      const ev = latestPointerEvent;
      if (!ev) return;

      const sid = resolveSocketAtPoint(ev.clientX, ev.clientY, ev.target);
      if (sid !== hoveredSocketId) {
        hoveredSocketId = sid;
        updateWireHoverHighlight();
        if (logicProbeActive) {
          if (sid) highlightNetForSocket(sid);
          else clearNetHighlight();
        }
      }

      setSnapTargetSocket(sid);

      if (pendingFromId) {
        previewPointer = getKitRelativePoint(ev.clientX, ev.clientY);
        renderWirePreview();
      }

      if (sid) {
        showSocketTooltip(sid, ev.clientX, ev.clientY);
      } else if (hoveredWireId && wireDomMap[hoveredWireId] && !pendingFromId) {
        const st = lastState || global.CircuitEngine.getState();
        const w = st.wires.find(function (item) { return item.id === hoveredWireId; });
        if (w) showWireTooltip(w, ev.clientX, ev.clientY);
      } else {
        hideTooltip();
      }
    }

    kit.addEventListener('pointermove', function (ev) {
      latestPointerEvent = { clientX: ev.clientX, clientY: ev.clientY, target: ev.target };
      if (pointerMoveRaf === null) {
        pointerMoveRaf = requestAnimationFrame(processPointerMove);
      }
    });

    kit.addEventListener('mouseleave', function () {
      hoveredSocketId = null;
      setSnapTargetSocket(null);
      updateWireHoverHighlight();
      if (logicProbeActive) clearNetHighlight();
      if (!hoveredWireId) hideTooltip();
    });

    kit.addEventListener('contextmenu', function (ev) {
      if (pendingFromId) {
        ev.preventDefault();
        cancelPendingWire();
        return;
      }
      // Also support right-clicking directly on a wired socket to remove the latest wire attached to it
      const sid = resolveSocketAtPoint(ev.clientX, ev.clientY, ev.target);
      if (sid && lastState && lastState.wires.length > 0) {
        for (let i = lastState.wires.length - 1; i >= 0; i--) {
          const w = lastState.wires[i];
          if (w.from === sid || w.to === sid) {
            ev.preventDefault();
            removeWireWithFeedback(w.id);
            return;
          }
        }
      }
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { cancelPendingWire(); closeZifPicker(); closePinoutModal(); return; }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
        const tag = document.activeElement ? document.activeElement.tagName : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        ev.preventDefault();
        if (global.CircuitEngine.undoLastWire()) playClickSound(440, 0.025, 0.06);
      }
    });

    document.addEventListener('click', function (ev) {
      if (!ev.target.closest('#zif-picker-popover') && !ev.target.closest('.zif-socket-well') && !ev.target.closest('.slot-status-pill')) {
        closeZifPicker();
      }
    });
  }

  /* =========================================================================
   * 7. TOP BAR, DRAWER TOGGLES, POWER, MONO PULSE & CLOCK SCHEDULER
   * ========================================================================= */

  function setWireColor(color) {
    if (!color) return;
    activeWireColor = color;
    const swatches = document.querySelectorAll('#wire-swatches .color-swatch');
    for (let i = 0; i < swatches.length; i++) swatches[i].classList.toggle('active', swatches[i].getAttribute('data-color') === color);
    if (pendingFromId) renderWirePreview();
  }

  function toggleLabSidebar(forceOpen) {
    const sidebar = document.getElementById('lab-sidebar');
    const btn = document.getElementById('btn-toggle-sidebar');
    if (!sidebar) return;
    const willOpen = forceOpen !== undefined ? Boolean(forceOpen) : sidebar.classList.contains('collapsed');
    sidebar.classList.toggle('collapsed', !willOpen);
    if (btn) { btn.classList.toggle('active', willOpen); btn.setAttribute('aria-expanded', String(willOpen)); }
    scheduleWireRender();
    setTimeout(scheduleWireRender, 240);
  }

  function toggleIcTray(forceOpen) {
    const drawer = document.getElementById('ic-tray-drawer');
    const btn = document.getElementById('btn-ic-tray');
    if (!drawer) return;
    const willOpen = forceOpen !== undefined ? Boolean(forceOpen) : drawer.classList.contains('collapsed');
    if (willOpen) toggleWiringLog(false);
    drawer.classList.toggle('collapsed', !willOpen);
    if (btn) { btn.classList.toggle('active', willOpen); btn.setAttribute('aria-expanded', String(willOpen)); }
    scheduleWireRender();
    setTimeout(scheduleWireRender, 240);
  }

  function toggleWiringLog(forceOpen) {
    const drawer = document.getElementById('wiring-log-drawer');
    const btn = document.getElementById('btn-wiring-log');
    if (!drawer) return;
    const willOpen = forceOpen !== undefined ? Boolean(forceOpen) : drawer.classList.contains('collapsed');
    if (willOpen) toggleIcTray(false);
    drawer.classList.toggle('collapsed', !willOpen);
    if (btn) { btn.classList.toggle('active', willOpen); btn.setAttribute('aria-expanded', String(willOpen)); }
    if (willOpen) renderWiringLog(lastState || global.CircuitEngine.getState(), true);
    scheduleWireRender();
    setTimeout(scheduleWireRender, 240);
  }

  function bindTopBarAndUtilityControls() {
    document.getElementById('wire-swatches').addEventListener('click', function (ev) {
      const btn = ev.target.closest('.color-swatch');
      if (btn) setWireColor(btn.getAttribute('data-color'));
    });
    const chkAutoColor = document.getElementById('chk-auto-color');
    chkAutoColor.addEventListener('change', function () { autoColorPower = chkAutoColor.checked; if (pendingFromId) renderWirePreview(); });

    const opacitySlider = document.getElementById('slider-wire-opacity');
    const opacityVal = document.getElementById('wire-opacity-val');
    opacitySlider.addEventListener('input', function () {
      const pct = Number(opacitySlider.value);
      document.documentElement.style.setProperty('--wire-opacity', String(pct / 100));
      opacityVal.textContent = pct + '%';
    });

    document.getElementById('btn-ic-tray').addEventListener('click', function () { toggleIcTray(); });
    document.getElementById('btn-close-ic-tray').addEventListener('click', function () { toggleIcTray(false); });
    document.getElementById('btn-wiring-log').addEventListener('click', function () { toggleWiringLog(); });
    document.getElementById('btn-close-wiring-log').addEventListener('click', function () { toggleWiringLog(false); });
    document.getElementById('btn-copy-wiring-log').addEventListener('click', copyWiringLogToClipboard);

    const btnVis = document.getElementById('btn-toggle-wires-vis');
    btnVis.addEventListener('click', function () {
      wiresVisible = !wiresVisible;
      document.getElementById('trainer-kit').classList.toggle('wires-hidden', !wiresVisible);
      btnVis.textContent = wiresVisible ? 'Hide Wires' : 'Show Wires';
      btnVis.setAttribute('aria-pressed', String(wiresVisible));
    });

    const btnFlow = document.getElementById('btn-signal-flow');
    btnFlow.addEventListener('click', function () {
      signalFlowActive = !signalFlowActive;
      btnFlow.classList.toggle('active', signalFlowActive);
      btnFlow.setAttribute('aria-pressed', String(signalFlowActive));
      document.body.classList.toggle('signal-flow-active', signalFlowActive);
      const legend = document.getElementById('status-flow-legend');
      if (legend) legend.classList.toggle('hidden', !signalFlowActive);
      if (lastState) updateSocketSignalFlowClasses(lastState);
      playClickSound(signalFlowActive ? 1020 : 680, 0.022, 0.06);
      showToast(signalFlowActive ? 'Live Signal Flow ON — tracing 1 / 0 / Z / X across all wires & pins.' : 'Live Signal Flow OFF.', 'ok');
    });

    const btnProbe = document.getElementById('btn-logic-probe');
    btnProbe.addEventListener('click', function () {
      logicProbeActive = !logicProbeActive;
      btnProbe.classList.toggle('active', logicProbeActive);
      btnProbe.setAttribute('aria-pressed', String(logicProbeActive));
      document.body.classList.toggle('logic-probe-active', logicProbeActive);
      if (logicProbeActive) { cancelPendingWire(); showToast('Logic Probe enabled — hover or click any socket to inspect live state & net.', 'ok'); }
      else { clearNetHighlight(); hideTooltip(); }
    });

    document.getElementById('btn-ttl-mode').addEventListener('click', function () {
      global.CircuitEngine.setStrictMode(!global.CircuitEngine.getState().strictMode);
      playClickSound(840, 0.02, 0.06);
    });
    document.getElementById('btn-undo-wire').addEventListener('click', function () { if (global.CircuitEngine.undoLastWire()) playClickSound(440, 0.025, 0.06); });
    document.getElementById('btn-sc-undo').addEventListener('click', function () { if (global.CircuitEngine.undoLastWire()) playClickSound(440, 0.025, 0.06); });
    document.getElementById('btn-clear-wires').addEventListener('click', function () { cancelPendingWire(); global.CircuitEngine.clearWires(); playClickSound(380, 0.03, 0.07); });
    document.getElementById('btn-reset-board').addEventListener('click', function () {
      cancelPendingWire(); closeZifPicker();
      if (monoPulseTimer) { clearTimeout(monoPulseTimer); monoPulseTimer = null; }
      global.CircuitEngine.resetAll();
      playClickSound(300, 0.04, 0.08);
      showToast('Trainer board reset.', 'ok');
    });
    document.getElementById('btn-toggle-sidebar').addEventListener('click', function () { toggleLabSidebar(); });

    document.getElementById('btn-power-toggle').addEventListener('click', function () {
      const curr = global.CircuitEngine.getState().powerOn;
      if (monoPulseTimer) { clearTimeout(monoPulseTimer); monoPulseTimer = null; }
      playClickSound(curr ? 420 : 1200, 0.04, 0.11);
      global.CircuitEngine.setPower(!curr);
    });

    const btnMono = document.getElementById('btn-mono-pulse');
    const btnMonoMode = document.getElementById('btn-mono-mode');
    btnMonoMode.addEventListener('click', function () {
      monoModeOneShot = !monoModeOneShot;
      btnMonoMode.textContent = monoModeOneShot ? '250ms' : 'Hold';
      btnMonoMode.classList.toggle('active', monoModeOneShot);
      playClickSound(900, 0.02, 0.05);
    });
    function releaseMonoHold() {
      if (monoModeOneShot) return;
      if (global.CircuitEngine.getState().monoPressed) { btnMono.classList.remove('pressed'); global.CircuitEngine.setMonoPulse(false); }
    }
    btnMono.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      playClickSound(980, 0.022, 0.08);
      if (monoModeOneShot) {
        if (monoPulseTimer) clearTimeout(monoPulseTimer);
        btnMono.classList.add('pressed');
        global.CircuitEngine.setMonoPulse(true);
        monoPulseTimer = setTimeout(function () { monoPulseTimer = null; btnMono.classList.remove('pressed'); global.CircuitEngine.setMonoPulse(false); }, 250);
      } else {
        btnMono.classList.add('pressed');
        global.CircuitEngine.setMonoPulse(true);
      }
    });
    btnMono.addEventListener('pointerup', releaseMonoHold);
    btnMono.addEventListener('pointerleave', releaseMonoHold);
    btnMono.addEventListener('pointercancel', releaseMonoHold);

    const btnClockRun = document.getElementById('btn-clock-run');
    btnClockRun.addEventListener('click', function () {
      clockRunning = !clockRunning;
      btnClockRun.textContent = clockRunning ? 'Run' : 'Paused';
      btnClockRun.classList.toggle('active', clockRunning);
      btnClockRun.setAttribute('aria-pressed', String(clockRunning));
      playClickSound(clockRunning ? 920 : 540, 0.02, 0.06);
    });

    const kit = document.getElementById('trainer-kit');
    if (typeof ResizeObserver !== 'undefined' && kit) {
      new ResizeObserver(scheduleWireRender).observe(kit);
    }
    global.addEventListener('resize', scheduleWireRender);
    ['workbench', 'lab-sidebar', 'ic-tray-drawer', 'wiring-log-drawer'].forEach(function (id) {
      const node = document.getElementById(id);
      if (node) {
        node.addEventListener('scroll', scheduleWireRender, { passive: true });
        node.addEventListener('transitionend', scheduleWireRender);
      }
    });
  }

  function startClockScheduler() {
    if (clockHeartbeatTimer) clearInterval(clockHeartbeatTimer);
    const nowPerf = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    CLOCK_SCHEDULE.forEach(function (item) { clockNextTick[item.id] = nowPerf + item.halfPeriodMs; });
    clockHeartbeatTimer = setInterval(function () {
      const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      if (!clockRunning || !lastState || !lastState.powerOn) {
        for (let i = 0; i < CLOCK_SCHEDULE.length; i++) {
          clockNextTick[CLOCK_SCHEDULE[i].id] = now + CLOCK_SCHEDULE[i].halfPeriodMs;
        }
        return;
      }
      const activeChannels = new Set(['clk-1hz']);
      for (let i = 0; i < lastState.wires.length; i++) {
        const w = lastState.wires[i];
        if (w.from.indexOf('clk-') === 0) activeChannels.add(w.from);
        if (w.to.indexOf('clk-') === 0) activeChannels.add(w.to);
      }
      if (hoveredSocketId && hoveredSocketId.indexOf('clk-') === 0) activeChannels.add(hoveredSocketId);
      for (let i = 0; i < CLOCK_SCHEDULE.length; i++) {
        const item = CLOCK_SCHEDULE[i];
        if (!activeChannels.has(item.id)) {
          clockNextTick[item.id] = now + item.halfPeriodMs;
          continue;
        }
        if (now >= clockNextTick[item.id]) {
          // Drift-compensated advance (with cap after background tab suspension)
          clockNextTick[item.id] += item.halfPeriodMs;
          if (now - clockNextTick[item.id] > item.halfPeriodMs * 2) {
            clockNextTick[item.id] = now + item.halfPeriodMs;
          }
          global.CircuitEngine.tickClock(item.id);
        }
      }
    }, 10);
  }

  /* =========================================================================
   * 8. REACTIVE RENDER LOOP
   * ========================================================================= */

  function updateSevenSeg(digitIndex, charVal) {
    const segs = bcdDigitSegments[digitIndex];
    if (!segs) return;
    const isErr = charVal === 'X';
    const pattern = SEVEN_SEG_MAP[charVal] || SEVEN_SEG_MAP[''];
    const keys = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    for (let i = 0; i < keys.length; i++) {
      const poly = segs[keys[i]];
      if (!poly) continue;
      poly.classList.toggle('on', !isErr && pattern[i] === 1);
      poly.classList.toggle('error-x', isErr && pattern[i] === 1);
    }
  }

  function renderState(state) {
    lastState = state;
    const btnPower = document.getElementById('btn-power-toggle');
    const ledPower = document.getElementById('led-power');
    if (btnPower) { btnPower.classList.toggle('on', state.powerOn); btnPower.setAttribute('aria-checked', String(state.powerOn)); }
    if (ledPower) ledPower.classList.toggle('on', state.powerOn);

    const btnTtl = document.getElementById('btn-ttl-mode');
    if (btnTtl) {
      btnTtl.textContent = state.strictMode ? 'Strict TTL' : 'Real TTL';
      btnTtl.classList.toggle('active', state.strictMode);
      btnTtl.setAttribute('aria-pressed', String(state.strictMode));
    }

    const ledClock = document.getElementById('led-clock');
    if (ledClock) ledClock.classList.toggle('on', Boolean(state.powerOn && state.clocks['clk-1hz'] === 1));

    const btnMono = document.getElementById('btn-mono-pulse');
    if (btnMono && !monoModeOneShot) btnMono.classList.toggle('pressed', state.monoPressed);

    for (let i = 1; i <= 10; i++) {
      const led = outputLedEls[i];
      if (!led) continue;
      const val = state.powerOn ? state.outputs[i] : 'Z';
      const isHigh = val === '1';
      const isLow = val === '0';
      const isConflict = val === 'X';
      led.classList.toggle('on', isHigh);
      led.classList.toggle('state-1', isHigh);
      led.classList.toggle('state-0', isLow);
      led.classList.toggle('conflict', isConflict);
      const nextTitle = 'Output LED ' + i + ' — ' + formatStateLabel(val);
      if (led.title !== nextTitle) led.title = nextTitle;
    }

    updateSevenSeg(1, state.bcdDigits[1]);
    updateSevenSeg(2, state.bcdDigits[2]);

    for (let i = 1; i <= 10; i++) {
      const isHigh = state.switches[i] === 1;
      if (switchToggleEls[i]) { switchToggleEls[i].classList.toggle('on', isHigh); switchToggleEls[i].setAttribute('aria-checked', String(isHigh)); }
      if (switchDotEls[i]) switchDotEls[i].classList.toggle('high', state.powerOn && isHigh);
    }

    for (let s = 1; s <= 4; s++) renderSeatedIC(s, state);

    renderSlotStatusBar(state);
    renderWiringLog(state);

    const scBanner = document.getElementById('short-circuit-banner');
    const scDetails = document.getElementById('sc-details');
    if (scBanner && scDetails) {
      if (state.shortCircuits.length > 0) {
        scBanner.classList.remove('hidden');
        scDetails.textContent = state.shortCircuits.map(function (sc) { return sc.message; }).join('  |  ');
      } else {
        scBanner.classList.add('hidden');
      }
    }

    renderWires(state);
  }

  /* =========================================================================
   * 9. SHARED PUBLIC UI CONTRACT (window.TrainerUI)
   * ========================================================================= */

  function highlightSockets(socketIds, durationMs) {
    clearHighlights();
    if (!Array.isArray(socketIds)) return;
    for (let i = 0; i < socketIds.length; i++) {
      const elNode = socketElementMap[socketIds[i]];
      if (elNode) elNode.classList.add('lab-highlight');
    }
    if (typeof durationMs === 'number' && durationMs > 0) {
      highlightTimer = setTimeout(function () { highlightTimer = null; clearHighlights(); }, durationMs);
    }
  }

  function clearHighlights() {
    if (highlightTimer) { clearTimeout(highlightTimer); highlightTimer = null; }
    const els = document.querySelectorAll('.lab-highlight');
    for (let i = 0; i < els.length; i++) els[i].classList.remove('lab-highlight');
  }

  global.TrainerUI = {
    render: function () { renderState(global.CircuitEngine.getState()); },
    getSidebarMount: function () { return document.getElementById('lab-sidebar'); },
    getModalMount: function () { return document.getElementById('pinout-modal-root'); },
    isProbeMode: function () { return logicProbeActive; },
    isSignalFlowMode: function () { return signalFlowActive; },
    onPinoutRequest: function (cb) { if (typeof cb === 'function') pinoutCallbacks.push(cb); },
    openPinoutModal: openPinoutModal,
    closePinoutModal: closePinoutModal,
    openZifPicker: openZifPicker,
    toggleLabSidebar: toggleLabSidebar,
    toggleIcTray: toggleIcTray,
    toggleWiringLog: toggleWiringLog,
    setWireColor: setWireColor,
    rerenderWires: scheduleWireRender,
    highlightSockets: highlightSockets,
    clearHighlights: clearHighlights,
    showToast: showToast,
    resolveSocketAtPoint: resolveSocketAtPoint,
    getSocketElement: function (socketId) { return socketElementMap[socketId] || null; }
  };

  function init() {
    if (!global.CircuitEngine || !global.IC_DATABASE) {
      if (typeof console !== 'undefined' && console.error) console.error('engine.js must be loaded before ui.js');
      return;
    }
    buildBcdPanel();
    buildOutputsPanel();
    buildZifBays();
    buildLogicInputsPanel();
    buildBreadboard();
    buildIcTray();
    buildSlotStatusBar();
    indexAllSockets();
    bindTopBarAndUtilityControls();
    bindBoardEvents();
    global.CircuitEngine.subscribe(renderState);
    renderState(global.CircuitEngine.getState());
    startClockScheduler();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
