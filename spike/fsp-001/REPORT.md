# FSP-001 Report — DAP Observer and Debugger Preservation

- **Experiment:** FSP-001 (`project-definition/20-feasibility-spike-plan.md`, RFS-001, RFS-002)
- **Authorization:** Authorized under ADR-025 (`project-definition/14-decision-log.md`)
- **Run timestamp:** `2026-12-04T15:51:54.698Z`
- **Overall Result:** **PASS** (all acceptance criteria passed; review and explicit acceptance required before FSP-002)

---

## 1. Experiment Summary

FSP-001 tested whether a VS Code extension using `vscode.debug.registerDebugAdapterTrackerFactory` can observe the installed JavaScript debugger (`js-debug`) session lifecycle and allowlisted DAP traffic in both directions (`editor->da` and `da->editor`) without mutating messages, retaining arbitrary payloads/values, or altering normal TypeScript/Node.js debugging behavior.

Both an uninstrumented baseline run (`mode=off`, tracker factory not registered) and an observed run (`mode=on`, tracker factory active) executed the same automated debugging sequence against a TypeScript fixture compiled with source maps. Both runs exited with code `0`, zero suite failures, identical debugging control behavior, and byte-for-byte identical application side-effect markers (`markers-off.txt` == `markers-on.txt`).

---

## 2. Environment and Version Details

Recorded directly from `results/comparison.json`:

| Component | Exact Observed Version |
| --- | --- |
| Operating System | `win32 10.0.26100 (x64)` (Windows 11) |
| Node.js | `v26.13.1` |
| Visual Studio Code | `1.149.0` (`fd90a6deb021003d28f232fd2199a70348aa3d28`, `x64`) |
| Built-in Node Debugger | `js-debug` (`pwa-node` session type resolved from launch `type: "node"`) |
| TypeScript (fixture build) | `Version 5.9.3` |
| `@vscode/test-electron` | `^2.4.1` |

---

## 3. Experimental Setup and Methodology

### Harness (`spike/fsp-001/`)

1. **Extension (`ext/src/extension.js`):**
   - Reads `.mode` at activation.
   - In `mode=off`, registers nothing (baseline).
   - In `mode=on`, subscribes to `vscode.debug.onDidStartDebugSession`, `vscode.debug.onDidTerminateDebugSession`, and `vscode.debug.registerDebugAdapterTrackerFactory('*', ...)`.
   - Extracts only allowlisted DAP metadata: direction (`editor->da` / `da->editor`), protocol `type` (`request` / `response` / `event`), command/event category name (counting un-allowlisted names under `other` + `other:<method>`), and lifecycle hooks (`onWillStartSession`, `onWillStopSession`, `onError`, `onExit`).
   - Computes a transient in-memory SHA-256 hash of `JSON.stringify(message)` before and after reading metadata in `onWillReceiveMessage` and `onDidSendMessage` (without storing either the message or hash) to verify `mutationCount === 0`.

2. **Fixture (`fixture/main.ts` -> `fixture/compiled/main.js` + `main.js.map`):**
   - Exercises nested function calls (`main -> work -> pausePoint -> marker`, `add`, `sideEffect`), a loop (`i = 0, 1`), local variables, and an async `sleep(2200)` window for testing `pause` while running.
   - Appends deterministic markers (`start:3`, `side-effect:5`, `pause 0`, `pause 1`, `done`) to `FSP001_OUT`.

3. **Test Scenario (`suite/index.js`):**
   - Registers a `SourceBreakpoint` at `fixture/main.ts:26` (`const label = 'pause ' + i;`).
   - Launches an in-memory `type: 'node'` configuration with `outFiles` pointing to `fixture/compiled/*.js`.
   - Identifies the parent `pwa-node` session and child target `pwa-node` session.
   - Exercises: breakpoint stop mapped to `main.ts:26`, `threads`, `stackTrace`, `scopes`, `variables` (verifies local `i`), `next` (step-over to line 27), `stepIn` (enters `marker` at line 14, depth 12), `continue` (second breakpoint stop at `i=1`), `continue` into `sleep(2200)` + `pause` while running, and final `continue` to normal completion and session termination.

4. **Comparison & Audit (`run-test.mjs`):**
   - Executes `mode=off` then `mode=on`.
   - Compares `markers-off.txt` and `markers-on.txt` byte-for-byte.
   - Audits serialized `tracker-on.json` to ensure zero retained `"arguments"`, `"body"`, `"variables"`, `"stackFrames"`, or fixture runtime values.

---

## 4. Results Against Acceptance Criteria

| Criterion (FSP-001 / RFS-001 / RFS-002) | Result | Observed Evidence |
| --- | --- | --- |
| Tracker identifies session & debug type | **PASS** | Identified parent (`9d4af769-dda1-44f9-8076-a685b2c36c5c`, `pwa-node`) and child (`89c7bbbf-a656-42c7-aaa3-e8e70bbced54`, `pwa-node`) via both tracker and VS Code session events. |
| Records session start and termination | **PASS** | `onWillStartSession` + `onWillStopSession` recorded for both sessions; `onDidStartDebugSession` and `onDidTerminateDebugSession` recorded for both sessions in `vscodeSessions`. |
| Observes allowlisted DAP traffic (both directions) | **PASS** | Observed `359` total DAP messages (`24` parent, `335` child), including `initialize`, `launch`, `initialized`, `setBreakpoints` (2), `breakpoint` (1), `configurationDone`, `threads` (22), `stackTrace` (24), `scopes` (4), `variables` (3), `next` (1), `stepIn` (1), `continue` (3), `pause` (1), `stopped` (5), `continued` (5), `terminated` (2), `disconnect` (2). |
| No full DAP messages or raw values retained | **PASS** | `payloadAudit.ok === true`, `violationsCount === 0`, `hitKeys === []`, `hitValues === []`. |
| Tracker does not mutate messages or destabilize adapter | **PASS** | `mutationCount === 0` across all `359` messages; `observedExitOk === true`; zero errors in `suite-on.json`. |
| Breakpoint, pause, continue, step-over, step-into, stack, variables behave same as baseline | **PASS** | Both `suite-off.json` and `suite-on.json` passed all steps identically (`main.ts:26` hit, 11 frames, scopes `Local: pausePoint`/`Closure`/`Global`, step-over `26->27`, step-in `marker:14` depth `12`, 2nd stop `pausePoint:26`, pause while running at `process.processTimers:604`, clean termination). `markers-off.txt` === `markers-on.txt` (`5` lines: `start:3`, `side-effect:5`, `pause 0`, `pause 1`, `done`). |

---

## 5. Technical Evidence and Harness Fixes During Experiment

During initial harness development, three harness defects were diagnosed and fixed (without modifying acceptance criteria):
1. `ext/src/extension.js` resolved `SPIKE_ROOT` three levels up (`spike/`) instead of two (`spike/fsp-001/`), causing `.mode` not to be found. Fixed to `path.resolve(__dirname, '..', '..')`.
2. `suite/index.js` initially queried `threads` on the parent `pwa-node` supervisor session (which legitimately returns `threads: []`), and checked `vscode.SourceBreakpoint.verified` (a property that does not exist on the VS Code Extension API `SourceBreakpoint`). Fixed to track the child `pwa-node` target session (`session.parentSession`) and verify breakpoint binding at the mapped TS frame (`main.ts:26`) plus DAP `setBreakpoints`/`breakpoint` in the tracker.
3. `run-test.mjs` called `Code.exe --version` directly, which on Windows launches a GUI Electron instance and hangs. Switched to `bin\code.cmd --version`.

All final evidence files in `spike/fsp-001/results/` were generated after the final harness edit:
- `results/comparison.json`
- `results/tracker-on.json`
- `results/suite-off.json`
- `results/suite-on.json`
- `results/markers-off.txt`
- `results/markers-on.txt`

---

## 6. Observations and Known Limitations

1. **Multi-session `js-debug` hierarchy (`pwa-node`):** Launching a `"type": "node"` configuration starts a parent `pwa-node` supervisor session (`24` DAP messages, `0` threads) and a child `pwa-node` target session (`335` DAP messages, `firstStoppedSeen: true`). Tracking only `type: 'node'` or assuming a single session per launch would miss the actual execution session.
2. **Shutdown lifecycle quirk:** For the in-process `js-debug` adapter, `DebugAdapterTracker.onError("connection closed")` fired immediately prior to `onWillStopSession` on clean disconnect, and `DebugAdapterTracker.onExit` was not invoked. `vscode.debug.onDidTerminateDebugSession` fired reliably for both child and parent sessions.
3. **`js-debug` non-standard DAP commands & high-volume events:** `js-debug` emitted custom DAP requests (`enableNetworking`, `canEmulate`, `breakpointLocations`) and `173` `loadedSource` events for a minimal Node fixture. Any production tracker must keep an explicit allowlist and avoid logging/storing `loadedSource` bursts.
4. **Scope boundary:** FSP-001 exercised a single direct Node launch with source maps on Windows (`Code.exe` with `--disable-extensions` excluding non-builtin extensions). Attach sessions, npm/script launches, worker threads, child target processes, and coexistence with arbitrary third-party debug extensions were not tested here (deferred to FSP-002/FSP-003+).
5. **What DAP alone cannot provide:** As expected, DAP traffic only captured protocol lifecycle, stops, and suspended-state stack/scope/variable requests—not continuous function call/return data-flow telemetry.

---

## 7. Hypotheses Confirmed or Rejected

- **Confirmed:** A `DebugAdapterTrackerFactory` can passively observe `js-debug` (`pwa-node`) sessions and allowlisted DAP metadata in both directions without mutating messages or altering normal TypeScript/Node.js debugging behavior.
- **Confirmed:** Actual `js-debug` debug type discovery is necessary (`node` resolves to `pwa-node` with parent/child sessions).
- **Confirmed:** Continuous runtime execution and data-flow graphs cannot be obtained from DAP alone without pausing execution, supporting the baseline architecture's runtime-instrumentation lane (ADR-024, Docs 18/19/20).

---

## 8. Architecture Implications

1. Registering for `'pwa-node'` (and handling parent/child session trees via `session.parentSession`) is mandatory for Node.js `js-debug` integration.
2. Session termination tracking in the host should rely on `onWillStopSession` + `vscode.debug.onDidTerminateDebugSession` rather than assuming `DebugAdapterTracker.onExit` always fires or treating `onError("connection closed")` at shutdown as a session failure.
3. The FSP-001 mechanism is validated for the tested narrow compatibility lane; ADR-018 through ADR-024 remain design-accepted (`Accepted (design; implementation validation pending)`) pending FSP-002 through FSP-010.

---

## 9. Recommendation

**Proceed** to review and accept FSP-001, and authorize **FSP-002 (Non-persistent launch bootstrap injection)** as the next isolated feasibility experiment. Do not begin FSP-002 until FSP-001 is reviewed and explicitly authorized.
