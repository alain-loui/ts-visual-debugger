# FSP-003 Report — Node Module Hooks and Instrumentation Feasibility

- **Experiment:** FSP-003
- **Branch:** `spike/fsp-003-node-module-hooks`
- **Authorization:** ADR-025
- **Run timestamp:** `2026-12-04T20:22:25.869Z`
- **Overall verdict:** **PARTIAL PASS**

## 1. Environment

| Component | Exact observed |
|---|---|
| OS | Windows `win32 10.0.26100 x64` |
| Architecture | x64 |
| VS Code | `1.149.0` |
| VS Code commit | `fd90a6deb021003d28f232fd2199a70348aa3d28` |
| TypeScript | `5.9.3` |
| Node 26 | `v26.13.1` |
| Node 24 primary | `v24.13.1` |
| Node 22 experimental | `v22.21.1` |

Machine-readable evidence: `spike/fsp-003/results/comparison.json`.
The js-debug retry evidence: `spike/fsp-003/results/debugger-comparison.json`.

## 2. Commands executed

```powershell
npm install
npm run build
npm test
npm run test:debugger
```

The matrix executed CJS and ESM fixtures, worker/spawn/fork/cluster probes, secondary-loader probes, failure probes, deregistration, and source-map line-shift modes.

## 3. Per-Node verdict

| Node | Verdict | Evidence |
|---|---|---|
| `v26.13.1` | **PASS for tested CLI scope** | `registerHooksAvailable=true`, CJS/ESM exit 0, application output identical |
| `v24.13.1` | **PASS for tested CLI scope** | `registerHooksAvailable=true`, CJS/ESM exit 0, application output identical |
| `v22.21.1` | **PASS for tested CLI scope** | `registerHooksAvailable=true`, CJS/ESM exit 0, application output identical |

These results do not claim ordinary js-debug preservation in a hooked session because the js-debug suite did not reach a breakpoint.

## 4. Acceptance criteria

| Criterion | Result | Notes |
|---|---|---|
| Baseline/hooked output and side effects | **PASS** | CJS and ESM stdout and fixture values matched on 22/24/26 |
| Ordinary js-debug behavior | **PASS for tested CJS lane** | Retry reached `pausePoint` in baseline and hooked `pwa-node` sessions, with original-TS line 10, stack/scopes/variables, next, step-in, continue, pause, continue and termination |
| Eligible-module-only transformation | **PASS** | Built-ins, `node_modules`, and `generated-excluded` were excluded; helper/main were transformed |
| CJS/ESM correctness | **PASS** | Independent CJS `--require` and ESM `--import` runs passed |
| Loader chaining/conflict detection | **PASS for observed chaining** | CJS and ESM secondary-loader chains ran; conflict mode failed open |
| Worker/child isolation | **PARTIAL** | Worker/fork/cluster exposed inherited preload in the harness; spawn was isolated; ownership markers prevented only the main-process hook claim in workers |
| Source-map and original-source debugging | **PASS for tested CJS lane** | Line-preserving/remapped modes executed; baseline and hooked js-debug sessions mapped `pausePoint` to `src/main.ts:10` |
| Shutdown/deregistration | **PASS for harness scope** | Explicit deregistration worked; registration error and process exits cleaned no application resources |

## 5. Confirmed capabilities

- `module.registerHooks()` is available and synchronously registers on Node `22.21.1`, `24.13.1`, and `26.13.1`.
- CJS can use `--require`; ESM can use `--import` with a valid `file:` URL.
- The hook delegates to `nextResolve`/`nextLoad` before transformation.
- Eligible modules can be transformed without changing fixture output.
- Built-ins, `node_modules`, excluded directories, and hook infrastructure are excluded.
- Registration failures and simulated transform failures fail open.
- Explicit deregistration disables future hook use.
- A missing CJS preload exits before application entry and must be guarded before launch.
- `spawn` does not inherit the tested `--require`; `fork` and `cluster` inherit it; worker threads expose it unless the bootstrap scopes ownership.

## 6. Partial results and failures

- The retry passed baseline and hooked CJS js-debug verification on Node `v26.13.1`.
- Worker/fork/cluster isolation is not a defensible universal process boundary: inherited preloads execute unless the target claim rejects them.
- A secondary ESM preload initially exposed a Windows URL invocation bug in the harness; the corrected relative-entry chain passed.
- No debugger control evidence was added by FSP-003 for step-in/step-over/pause/continue/termination under a hooked session.
- Source-map observations cover line-shift behavior, not VS Code breakpoint verification.

## 7. Untested scenarios

- macOS and Linux.
- js-debug attach mode.
- npm/pnpm/yarn launchers.
- integrated/external terminals.
- host `SIGKILL` and orphan cleanup.
- custom production loader implementation beyond the two test loaders.
- debugger controls under the hooked process on Node 24/22.

## 8. Architecture recommendation

Do not mark FSP-003 PASS. Keep `module.registerHooks()` as a constrained candidate:

- Node 24/26 are the only plausible primary lines for this API.
- Node 22 remains experimental.
- A production implementation must require explicit session/process ownership, fail-open launch guards, worker scoping, loader conflict detection, and source-map composition tests.
- The next experiment must be FSP-004 only after FSP-003 review and explicit authorization.

## 9. Next experiment

FSP-004 — Runtime Event Capture — remains explicitly unauthorized pending FSP-003 review.
