# FSP-002 — Non-persistent Launch Bootstrap Injection (Disposable Harness)

This directory contains the disposable feasibility spike harness for **FSP-002** only. It is not production extension code.

## Layout

- `bootstrap with spaces/bootstrap.cjs` — Minimal preload bootstrap placed intentionally in a directory with spaces to verify Windows `runtimeArgs` quoting under `js-debug`. Supports `ok`, `init-throw`, and `bad-config` modes while failing open on initialization/config errors.
- `fixture/` — Unmodified target Node.js TypeScript project:
  - `.vscode/launch.json` — Contains `"Launch Fixture"` (direct Node launch with user `runtimeArgs`, `args` with spaces, user `env.USER_CUSTOM_VAR`, and user `env.NODE_OPTIONS: "--max-old-space-size=512"`) and `"Unsupported NPM Script"` (`runtimeExecutable: "npm"`).
  - `src/main.ts` -> compiled to `compiled/main.js` + `compiled/main.js.map`.
- `ext/` — Disposable VS Code extension implementing:
  - In-memory Launch Configuration Builder (`buildInjectedLaunchConfig`) that validates direct Node launch eligibility, clones configurations in memory, creates a temporary session config in `os.tmpdir()` (`fsp002 temp <id>`), appends `--require <bootstrap>` to `runtimeArgs` without touching `NODE_OPTIONS`, and cleans up on `onDidTerminateDebugSession` / `dispose`.
  - Passive DAP Observer (preserving FSP-001 checks).
- `suite/index.js` — VS Code extension-host integration suite executing baseline (`Launch Fixture` unmodified), injected happy path, and 7 failure/edge scenarios.
- `run-test.mjs` — Orchestrator capturing exact versions, before/after SHA-256 hashes of all files in `fixture/`, safe non-secret environment snapshots, temp-dir checks, external unrelated Node process probe, and writing `results/comparison.json`.
- `results/` — Captured evidence (`baseline.json`, `experiment.json`, `comparison.json`).
- `REPORT.md` — Full FSP-002 feasibility experiment report.

## Setup & Reproducible Run Instructions

Prerequisites:
- Node.js (tested with `v26.13.1` on Windows `win32 10.0.26100 x64`)
- Visual Studio Code installed at `C:\Program Files\Microsoft VS Code\Code.exe` (tested with `1.149.0`)

Commands from `spike/fsp-002/`:

```powershell
npm install
npx tsc -p fixture/tsconfig.json
node run-test.mjs
```

Expected output:
- Runs `mode=baseline` (literal `.vscode/launch.json` `"Launch Fixture"`) and `mode=experiment` (in-memory cloned config + failure/cleanup matrix).
- Prints `PASS` for all 9 acceptance checks and `FSP-002 overall: PASS` with exit code `0`.
- Writes evidence artifacts to `results/`.
