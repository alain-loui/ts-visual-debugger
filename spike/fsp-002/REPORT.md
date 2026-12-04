# FSP-002 Report — Non-persistent Launch Bootstrap Injection

- **Experiment:** FSP-002 (`project-definition/20-feasibility-spike-plan.md`, RFS-003)
- **Authorization:** Explicitly authorized on `2026-12-04` under `ADR-025` (`project-definition/14-decision-log.md`)
- **Starting Baseline:** `spike/fsp-001-dap-observer` @ `7090467`
- **Branch:** `spike/fsp-002-launch-bootstrap`
- **Run timestamp:** `2026-12-04T16:14:42.671Z`
- **Overall Result:** **PASS** (all 9 acceptance criteria passed; FSP-003 remains **NOT authorized** pending owner review)

---

## 1. Experiment Summary & Hypothesis

FSP-002 tested whether a VS Code extension can clone a supported direct-Node `launch` configuration from `.vscode/launch.json` in memory, inject a temporary preload bootstrap (`--require`) into Node `runtimeArgs` without overwriting `NODE_OPTIONS` or modifying `.vscode/launch.json`, preserve ordinary `js-debug` debugging and application execution, isolate unrelated processes, handle initialization/launch failures safely, and clean up temporary session resources upon termination.

**Verdict:** **PASS.** All 9 acceptance criteria passed with concrete evidence in `results/comparison.json`.

---

## 2. Exact Environment & Versions

Recorded from `results/comparison.json`:

| Component | Exact Observed Version |
| --- | --- |
| Operating System | `win32 10.0.26100 (x64)` (Windows 11) |
| Node.js | `v26.13.1` |
| Visual Studio Code | `1.149.0` (`fd90a6deb021003d28f232fd2199a70348aa3d28`, `x64`) |
| Built-in Node Debugger | `js-debug` (`pwa-node` runtime type resolved from `type: "node"`) |
| TypeScript (fixture build) | `Version 5.9.3` |
| `@vscode/test-electron` | `^2.4.1` |

*Compatibility boundary:* Results apply strictly to the tested environment (`v26.13.1` on Windows x64, VS Code `1.149.0`) and are not generalized to Node `22`/`24` or macOS/Linux without separate runs.

---

## 3. Injection Mechanism Investigated & Why It Works

The harness injects the bootstrap by:
1. Reading `.vscode/launch.json` (`"Launch Fixture"`) and validating `type === "node"` (or `"pwa-node"`), `request === "launch"`, and `runtimeExecutable` absent or `"node"`.
2. Deep-cloning the configuration in memory (`JSON.parse(JSON.stringify(rawConfig))`).
3. Creating a session-scoped temp folder with spaces (`%TEMP%\fsp002 temp <id>`) containing a transient JSON config file (`session-<id>.json`).
4. Appending `['--require', '<abs>/bootstrap with spaces/bootstrap.cjs']` to `cloned.runtimeArgs` (preserving user `runtimeArgs: ['--trace-warnings']`).
5. Leaving `cloned.env.NODE_OPTIONS` untouched (`--max-old-space-size=512`), passing only transient `FSP002_*` variables in `cloned.env`.

**Why this mechanism works under `js-debug` on Windows:**
- `js-debug` passes `runtimeArgs` directly to `node.exe` as discrete process arguments (without shell string-splitting), so paths with spaces (`bootstrap with spaces\bootstrap.cjs` and `fsp002 temp ...`) survive Windows argument passing intact.
- `js-debug` uses `NODE_OPTIONS` (plus `VSCODE_INSPECTOR_OPTIONS`) to attach its own bootloader. Injecting our preload via `runtimeArgs` (`--require`) avoids touching or racing with `NODE_OPTIONS`, keeping both the user's `--max-old-space-size=512` and `js-debug`'s bootloader active.
- Unlike `NODE_OPTIONS`, CLI `--require` in `process.execArgv` does **not** automatically propagate to spawned Node child processes (`child_process.spawnSync(process.execPath, ...)`), even when `js-debug` auto-attaches a child debug session to that spawned process.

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
- **Unrelated process isolation:**
  - Child Node process spawned inside the injected session (`child_process.spawnSync`): `bootstrapLoaded: false`, `hasBootstrapRequire: false` (even though `js-debug` auto-attached a 3rd child DAP session to it).
  - External Node process spawned after the runs: `bootstrapLoaded: false`, `hasBootstrapRequire: false`.

---

## 7. Acceptance-Criteria Matrix

| Criterion | Status | Evidence Reference |
| --- | --- | --- |
| Bootstrap loaded before application entry | **PASS** | `results/comparison.json` -> `acceptanceCriteria.bootstrapLoadedBeforeEntry` |
| Normal `js-debug` debugging preserved | **PASS** | `results/comparison.json` -> `debuggerComparison.preserved: true` |
| `.vscode/launch.json` byte-for-byte unchanged | **PASS** | `results/comparison.json` -> `nonPersistence.launchJsonByteIdentical: true` |
| Project source/config/manifests unmodified | **PASS** | `results/comparison.json` -> `nonPersistence.fixtureUnchanged: true` |
| User & debugger `NODE_OPTIONS` preserved | **PASS** | `results/comparison.json` -> `acceptanceCriteria.nodeOptionsPreserved` |
| Target app output, args, stderr, behavior identical | **PASS** | `results/comparison.json` -> `appBehaviorComparison.match: true` |
| Unrelated / child Node processes isolated | **PASS** | `results/comparison.json` -> `unrelatedProcessProbe` |
| Temp resources cleaned & env non-persistent | **PASS** | `results/comparison.json` -> `nonPersistence` & `interruptedSessionCleanup` |
| Failure scenarios handled safely / fail-open | **PASS** | `results/comparison.json` -> `failureScenarios` |

---

## 8. Limitations & Untested Scenarios

1. **Single OS / Node / VS Code tested:** Tested only on Windows 11 (`win32 x64`), Node `v26.13.1`, VS Code `1.149.0`. Node `22` / `24`, macOS, and Linux were not executed here.
2. **Direct Node `launch` only:** `npm`/`pnpm`/`yarn` launchers, `attach` sessions, and ESM entry `--import` injection (FSP-003 scope) were not tested in FSP-002 (`Unsupported NPM Script` was verified to be rejected cleanly).
3. **`worker_threads` not tested:** While `child_process.spawnSync` did not inherit CLI `--require`, Node `worker_threads` *are* documented to inherit `execArgv` unless scoped; worker isolation belongs to FSP-003.
4. **External terminal consoles:** Tested with `console: "internalConsole"`; `integratedTerminal` / `externalTerminal` shell quoting was not tested.
5. **Hard process crash (`SIGKILL` of VS Code itself):** Cleanup on `onDidTerminateDebugSession` and `extension.dispose()` was tested (including forced `stopDebugging`), whereas sudden OS `SIGKILL` of the extension host leaves temp files in `os.tmpdir()` unless a startup sweep is added.

---

## 9. Architecture Implications & Readiness for FSP-003

- **Architecture implication 1:** `runtimeArgs` (`--require` / `--import`) is confirmed as the right non-persistent injection carrier for direct Node launches because it avoids colliding with `js-debug`'s `NODE_OPTIONS` bootloader and avoids leaking into spawned child Node processes.
- **Architecture implication 2:** Pre-launch existence validation of the bootstrap file is mandatory so missing files fail open rather than causing Node `MODULE_NOT_FOUND` pre-load aborts.
- **Architecture implication 3:** Production cleanup should combine `onDidTerminateDebugSession` + `dispose()` with a startup sweep of stale session temp directories in `os.tmpdir()`.
- **FSP-003 Readiness:** FSP-002 **PASS** indicates **FSP-003 (Node module-hook compatibility)** is technically ready for consideration once the project owner reviews FSP-002 evidence and explicitly authorizes FSP-003.
