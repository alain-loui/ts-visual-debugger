# FSP-001 — DAP Observer and Debugger Preservation (Disposable Harness)

This directory contains the disposable feasibility spike harness for **FSP-001** only. It is not production extension code.

## Layout

- `ext/` — Minimal VS Code extension registering a `DebugAdapterTrackerFactory` (`*`) when `.mode` is `on`. Records only allowlisted DAP metadata and session lifecycle events to `results/tracker-on.json`, without mutating or retaining full payloads.
- `fixture/` — Small TypeScript Node.js fixture (`main.ts`) compiled with external source maps (`compiled/main.js`, `compiled/main.js.map`). Writes deterministic side-effect markers to `FSP001_OUT`.
- `suite/index.js` — VS Code extension-host integration suite executing an identical debugging flow (TypeScript breakpoint, stack/scopes/variables inspection, step-over, step-into, second breakpoint continue, pause while running, final continue to termination) in both baseline (`off`) and observed (`on`) modes.
- `run-test.mjs` — Orchestrator running VS Code via `@vscode/test-electron`, comparing baseline vs observed marker files byte-for-byte, auditing `tracker-on.json` for payload leakage or message mutation, and writing `results/comparison.json`.
- `results/` — Captured experimental evidence (`suite-off.json`, `suite-on.json`, `markers-off.txt`, `markers-on.txt`, `tracker-on.json`, `comparison.json`).
- `REPORT.md` — Full FSP-001 feasibility experiment report.

## Reproducible Run Instructions

Prerequisites:
- Node.js (tested with `v26.13.1`)
- VS Code installed at `C:\Program Files\Microsoft VS Code\Code.exe` (tested with `1.149.0`)

Commands from `spike/fsp-001/`:

```powershell
npm install
npx tsc -p fixture/tsconfig.json
node run-test.mjs
```

Expected output:
- Runs `mode=off` (baseline) and `mode=on` (observed).
- Prints `PASS` for all five acceptance checks and `FSP-001 overall: PASS` with exit code `0`.
- Writes all evidence artifacts to `results/`.
