# DDCO Digital IC Trainer Kit Simulator

An interactive, browser-based **Digital Design & Computer Organization (DDCO) Digital IC Trainer Kit Simulator** built with pure HTML5, CSS3, and Vanilla JavaScript (zero external dependencies).

**Live Simulator:** https://prabalpratapsinghmer.github.io/ddco-ic-trainer-simulator/

## Features

- **Authentic Hardware Layout**: Top-panel Mono-Pulse generator, multi-frequency TTL Clock, and 10 top-lined bi-color Output LEDs & sockets (`1` = Red, `0` = `#CCFF33`); 4 × 16-pin ZIF IC bays (with 14-pin top-aligned seating and per-bay `+5V`/`GND`); 10 SPDT Logic Input switches; bottom-panel Power switch, Dual-digit 7-segment BCD-to-Decimal display (`A(1)..D(8)`), DC Power Supply, and interactive 400-hole Breadboard.
- **22 Datasheet-Accurate 74-Series TTL ICs**:
  - **Logic Gates (12):** `7400`, `7402`, `7404`, `7408`, `7410`, `7411`, `7420`, `7421`, `7427`, `7432`, `7486`, `74266`
  - **MSI Combinational (6):** `7483`, `7485`, `74138`, `74139`, `74151`, `74153`
  - **Sequential & Counters (4):** `7474`, `7476`, `7490`, `7495`
- **4-State Simulation Engine**: `'0'`, `'1'`, `'Z'`, `'X'` logic, Strict vs. Real TTL mode, short-circuit detection, 40-pass combinational relaxation with oscillation guard, two-phase ripple clock propagation, and a built-in 24-check non-destructive self-test (`CircuitEngine.runSelfTest()`).
- **Interactive Wiring & Diagnostics**: 60fps retained-mode SVG Bezier patch cords with magnetic pin snapping and effortless multi-wire pin shorting (right-click only to remove wires), wire-preserving chip hot-swap (`⇄`), searchable ZIF slot quick-picker, live per-slot power status bar, auto-generated Wiring Log drawer, Live Signal Flow wire/socket highlighting, Logic Probe mode, and SVG IC Pinout & Truth-Table Inspector.
- **12 Built-In DDCO Lab Experiments + Free Practice Tester**: Automated slot-agnostic truth-table verification for combinational labs (including `7485` 4-Bit Comparator), guided sequential verification (including `7490` Decade Ripple Counter to 7-segment BCD), and a Free Practice Quick Gate Auto-Tester.
