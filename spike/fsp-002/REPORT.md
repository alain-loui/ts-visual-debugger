# FSP-002 Report — Non-persistent Launch Bootstrap Injection

- **Experiment:** FSP-002 (`project-definition/20-feasibility-spike-plan.md`, RFS-003)
- **Authorization:** Explicitly authorized on `2026-12-04` under `ADR-025` (`project-definition/14-decision-log.md`)
- **Starting Baseline:** `spike/fsp-001-dap-observer` @ `7090467`
- **Branch:** `spike/fsp-002-launch-bootstrap` (evidence baseline commit `c3331d4`)
- **Run timestamp:** `2026-12-04T16:14:42.671Z`
- **Overall Result:** **PASS within tested scope (process isolation PARTIALLY PASS)** — FSP-003 remains **NOT authorized** pending owner review

---

## 1. Experiment Summary & Hypothesis

FSP-002 tested whether a VS Code extension can clone a supported direct-Node `launch` configuration from `.vscode/launch.json` in memory, inject a temporary preload bootstrap (`--require`) into Node `runtimeArgs` without overwriting `NODE_OPTIONS` or modifying `.vscode/launch.json`, preserve ordinary `js-debug` debugging and application execution, avoid leaking the bootstrap into tested `spawnSync()` Node processes, handle initialization/launch failures safely, and clean up temporary session resources upon termination.

**Verdict:** **PASS within tested scope**, with the broader process-isolation criterion formally assessed as **PARTIALLY PASS** (verified for `child_process.spawnSync()` and an external sibling `spawnSync()` Node process; `child_process.spawn()`, `child_process.fork()`, `cluster`, and `worker_threads` were not tested).

---

## 2. Exact Environment & Versions

Recorded from `results/comparison.json`:

| Component | Exact Observed Version |
| --- | --- |
| Operating System | `win32 10.0.26100 (x64)` (Windows 11) |
| Node.js | `v26.13.1` (Node 26 active LTS line) |
| Visual Studio Code | `1.149.0` (`fd90a6deb021003d28f232fd2199a70348aa3d28`, `x64`) |
| Built-in Node Debugger | `js-debug` (`pwa-node` runtime type resolved from `type: "node"`) |
| TypeScript (fixture build) | `Version 5.9.3` |
| `@vscode/test-electron` | `^2.4.1` |

*Compatibility reconciliation:* `17-technical-feasibility-assessment.md` §10 records version-pinned documentation facts for `v22.21.1` (Stability 1.1), `v24.13.1` (Stability 1.2), and `v26.14.0` (Stability 1.2). FSP-002 actually executed on **`v26.13.1`** (one patch release prior to `v26.14.0` on the Node 26 active LTS line). Results apply strictly to the tested environment (`v26.13.1`, Windows `win32 x64`, VS Code `1.149.0`, `console: "internalConsole"`) and are not generalized to Node `22`/`24` or macOS/Linux.

---

## 3. Injection Mechanism Investigated & Why It Works

The harness injects the bootstrap by:
1. Reading `.vscode/launch.json` (`"Launch Fixture"`) and validating `type === "node"` (or `"pwa-node"`), `request === "launch"`, and `runtimeExecutable` absent or `"node"`.
2. Deep-cloning the configuration in memory (`JSON.parse(JSON.stringify(rawConfig))`).
3. Creating a session-scoped temp folder with spaces (`%TEMP%\fsp002 temp <id>`) containing a transient JSON config file (`session-<id>.json`).
4. Appending `['--require', '<abs>/bootstrap with spaces/bootstrap.cjs']` to `cloned.runtimeArgs` (preserving user `runtimeArgs: ['--trace-warnings']`).
5. Leaving `cloned.env.NODE_OPTIONS` untouched (`--max-old-space-size=512`), passing only transient `FSP002_*` variables in `cloned.env`.

**Why this mechanism works under `js-debug` on Windows (and its process-propagation boundary):**
- `js-debug` passes `runtimeArgs` directly to `node.exe` as discrete process arguments (without shell string-splitting), so paths with spaces (`bootstrap with spaces\bootstrap.cjs` and `fsp002 temp ...`) survive Windows argument passing intact.
- `js-debug` uses `NODE_OPTIONS` (plus `VSCODE_INSPECTOR_OPTIONS`) to attach its own bootloader. Injecting our preload via `runtimeArgs` (`--require`) avoids touching or racing with `NODE_OPTIONS`, keeping both the user's `--max-old-space-size=512` and `js-debug`'s bootloader active.
- Unlike `NODE_OPTIONS` (which propagates to all Node child processes that inherit `process.env`), CLI `--require` in `process.execArgv` did **not** propagate into the tested `child_process.spawnSync(process.execPath, ...)` probe, even when `js-debug` auto-attached a child debug session to that spawned process.
- **Boundary across Node process/thread mechanisms:** This `spawnSync()` observation does **not** generalize to all Node process- or thread-creation APIs:
  - `child_process.spawn()` / `spawnSync()`: receives explicit args and does not inherit `process.execArgv` (only `spawnSync()` was tested).
  - `child_process.fork()`: **inherits `process.execArgv` by default** unless overridden via `options.execArgv`, so `--require` preloads can propagate into forked processes (untested).
  - `cluster` (`cluster.fork()`): built on `child_process.fork()`, so cluster workers **inherit `process.execArgv` by default** unless overridden via `cluster.setupPrimary({ execArgv })` (untested).
  - `worker_threads` (`new Worker(...)`): **inherits `process.execArgv` by default** unless overridden via `options.execArgv`, so `--require` preloads apply to worker threads by default unless the bootstrap explicitly scopes/disables itself in workers (untested; scoped to FSP-003).

**Why a pre-launch existence guard is mandatory:**
- When `--require` points to a nonexistent path (tested in `missingBootstrapRawRequire`), Node itself terminates before user entry with `exit code 1` (`Error: Cannot find module ...` on `internal/preload`). Therefore, the Launch Configuration Builder **must** verify bootstrap existence before injecting `--require` and fail open to an uninjected launch if missing (validated in `missingBootstrapPreLaunchGuard`).

---

## 4. Test Cases: Expected vs Actual Results

| # | Scenario | Expected | Actual Observed | Status |
| --- | --- | --- | --- | --- |
| 1 | Baseline (`"Launch Fixture"` unmodified) | App runs & debug controls succeed; no bootstrap loaded | `exitOk: true`, `bootstrapVisibleAtEntry: false`, `sum: 3`, `labels: ['pause-0:1','pause-1:2']`, `done: true`, all DAP controls pass | **PASS** |
| 2 | Injected happy path (`--require` in `runtimeArgs`, path with spaces) | Bootstrap loads before `main.ts` entry; `NODE_OPTIONS` & `args` & `runtimeArgs` preserved; debug controls match baseline | `bootstrapVisibleAtEntry: true`, `bootstrapLoadedBeforeApp: true` (`583049909367800 <= 583049918153600`), `hasUserMaxOldSpace: true`, `hasJsDebugBootloader: true`, `args: ['--greeting','hello world']`, `execArgvHasTraceWarnings: true`, stdout/stderr identical, all debug controls pass | **PASS** |
| 3a | Missing bootstrap (pre-launch guard) | Guard rejects injection and fails open to uninjected debug | `guardRejectedInjection: true`, `failOpenFallbackSucceeded: true` | **PASS** |
| 3b | Missing bootstrap (raw `--require` bypass) | Observe exact Node/`js-debug` failure & cleanup | Node exited code `1` (`Cannot find module ...` in `internal/preload`), `appRan: false`, `terminated: true`, `tempDirCleanedAfterTermination: true` | **PASS** |
| 4 | Guarded bootstrap init failure (`init-throw`) | Bootstrap fails safely; app and debugger continue | `loaded: true, initialized: false, failedSafe: true`, `debuggerPreserved: true`, `appCompleted: true`, `tempDirCleanedAfterTermination: true` | **PASS** |
| 5 | Malformed temp config (`bad-config`) | Bootstrap catches JSON parse error; app and debugger continue | `loaded: true, initialized: false, failedSafe: true`, `debuggerPreserved: true`, `appCompleted: true`, `tempDirCleanedAfterTermination: true` | **PASS** |
| 6 | Early target exit (`appMode: early-exit`) | Bootstrap loads; process exits `42`; session terminates & temp cleaned | `bootstrapLoaded: true`, `exitCode: 42`, `terminated: true`, `tempDirCleanedAfterTermination: true` | **PASS** |
| 7 | Interrupted cleanup (`stopDebugging` mid-run) | Temp dir removed on forced termination | `existedDuringRun: true`, `terminatedAfterStopDebugging: true`, `tempDirCleanedAfterTermination: true`, `activeTempDirsRemaining: 0` | **PASS** |
| 8 | Unsupported config (`runtimeExecutable: "npm"`) | Explicitly rejected without creating temp artifacts | `rejected: true` (`unsupported runtimeExecutable 'npm'`), `tempDirCreated: false` | **PASS** |

---

## 5. Debugger-Preservation Assessment (FSP-001 Validity)

- Both `baseline` and `injected` stopped at `fixture/src/main.ts:20` (`pausePoint`, source-mapped via `compiled/main.js.map`), produced `10` stack frames, inspected `Local: pausePoint` / `Closure` / `Global` scopes (`i` observed), stepped over (`20 -> 21`), stepped into (`add` at line `16`, depth `11`), hit the second breakpoint (`pausePoint:20`), paused while running (`process.processTimers`), and terminated cleanly.
- Passive DAP observer recorded `mutationCount === 0` across all DAP traffic.
- Observation: `js-debug` (`pwa-node`) does **not** emit DAP `exited` events on Node process exit; it emits `terminated` plus exit-code diagnostic lines in DAP `output` (`Process exited with code 42` / `code 1`).

---

## 6. Non-Persistence, Isolation & Failure-Handling Assessment

- **Fixture tree & `.vscode/launch.json`:** `6` files before and `6` files after; SHA-256 hashes identical (`launch.json`: `751` bytes, `sha256: db17faeeea2a53e3cfa295ba0e0256ad1090be8b3508d7f699ee60c6a4beebe8`).
- **Environment:** Safe snapshots of `NODE_OPTIONS`, `NODE_PATH`, `NODE_EXTRA_CA_CERTS`, `FSP002_OUT`, `FSP002_TEMP_CONFIG` matched identically before and after (`present: false`).
- **Temp artifacts:** `tempDirsBefore: []`, `tempDirsAfter: []`; all `fsp002 temp <id>` directories created in `%TEMP%` were deleted on termination.
- **Process isolation (narrowed to actual evidence):**
  - `child_process.spawnSync()` inside the injected session: `bootstrapLoaded: false`, `hasBootstrapRequire: false` (even though `js-debug` auto-attached a 3rd child DAP session to it).
  - External sibling `spawnSync()` Node process spawned after the runs: `bootstrapLoaded: false`, `hasBootstrapRequire: false`.
  - `child_process.spawn()`, `child_process.fork()`, `cluster`, and `worker_threads` were **not tested**; `fork()`, `cluster`, and `worker_threads` inherit `process.execArgv` by default in Node.js and therefore require explicit scoping/testing in FSP-003.

---

## 7. Acceptance-Criteria Matrix

| Criterion | Status | Evidence Reference & Scope |
| --- | --- | --- |
| Bootstrap loaded before application entry | **PASS** | `results/comparison.json` -> `acceptanceCriteria.bootstrapLoadedBeforeEntry` |
| Normal `js-debug` debugging preserved | **PASS** | `results/comparison.json` -> `debuggerComparison.preserved: true` |
| `.vscode/launch.json` byte-for-byte unchanged | **PASS** | `results/comparison.json` -> `nonPersistence.launchJsonByteIdentical: true` |
| Project source/config/manifests unmodified | **PASS** | `results/comparison.json` -> `nonPersistence.fixtureUnchanged: true` |
| User & debugger `NODE_OPTIONS` preserved | **PASS** | `results/comparison.json` -> `acceptanceCriteria.nodeOptionsPreserved` |
| Target app output, args, stderr, behavior identical | **PASS** | `results/comparison.json` -> `appBehaviorComparison.match: true` |
| Avoid unintended injection into unrelated/child processes | **PARTIALLY PASS** | Automated check in `results/comparison.json` (`unrelatedProcessesIsolated`) verified `child_process.spawnSync()` and external sibling `spawnSync()` only; `spawn()`, `fork()`, `cluster`, and `worker_threads` (which inherit `process.execArgv` by default) are **NOT TESTED** |
| Temp resources cleaned & env non-persistent | **PASS** | `results/comparison.json` -> `nonPersistence` & `interruptedSessionCleanup` (excluding host `SIGKILL`) |
| Failure scenarios handled safely / fail-open | **PASS** | `results/comparison.json` -> `failureScenarios` |

---

## 8. Untested Scenarios & Preserved Limitations

The following scenarios were **not tested** in FSP-002 (they are untested scenarios, not failures):
1. **Node.js 22 and 24** (only `v26.13.1` on the Node 26 line was tested).
2. **macOS and Linux** (only Windows `win32 10.0.26100 x64` was tested).
3. **Attach configurations** (`request: "attach"`).
4. **`npm`, `pnpm`, and `yarn` launches** (`Unsupported NPM Script` was verified to be rejected by configuration validation rather than executed with injection).
5. **Integrated and external terminals** (`integratedTerminal` / `externalTerminal`; only `console: "internalConsole"` was tested).
6. **ESM `--import` injection** (only CJS `--require` injection was tested in FSP-002).
7. **Worker-thread propagation (`worker_threads`)**, as well as `child_process.spawn()`, `child_process.fork()`, and `cluster` (`fork`/`cluster`/`worker_threads` inherit `process.execArgv` by default unless overridden/scoped).
8. **Extension-host forced termination (`SIGKILL`) and orphaned temporary resources** (only normal termination, `stopDebugging`, and `extension.dispose()` were tested).

---

## 9. Architecture Implications & Readiness for FSP-003

- **Architecture implication 1:** `runtimeArgs` (`--require` / `--import`) is confirmed as a viable non-persistent injection carrier for direct Node launches on Windows because it avoids colliding with `js-debug`'s `NODE_OPTIONS` bootloader and does not leak into `spawnSync()`. However, because `fork()`, `cluster`, and `worker_threads` inherit `process.execArgv` by default, the bootstrap itself must guard/scope execution in workers and secondary processes (FSP-003).
- **Architecture implication 2:** Pre-launch existence validation of the bootstrap file is mandatory so missing files fail open rather than causing Node `MODULE_NOT_FOUND` pre-load aborts.
- **Architecture implication 3:** Production cleanup should combine `onDidTerminateDebugSession` + `dispose()` with a startup sweep of stale session temp directories in `os.tmpdir()`.
- **FSP-003 Readiness:** FSP-002 provides the direct-launch bootstrap mechanism needed as a prerequisite for **FSP-003 (Node module-hook compatibility)**, subject to explicit project-owner authorization.
