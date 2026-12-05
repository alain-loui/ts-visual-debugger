# 20 — Technical Feasibility Spike Plan

- **Status:** Approved next engineering activity; no product implementation is authorized by this plan alone.
- **Primary outcome:** Evidence that the chosen debugger-companion and instrumentation approach can coexist with ordinary Node.js debugging and preserve original TypeScript source navigation.

## 1. Spike objective

Build a small, disposable technical test harness—not the production extension—to answer the highest-risk questions with repeatable experiments. Every experiment must preserve logs, fixture source, observed output, measurements, limitations and a decision recommendation.

## 2. Fixture project

Create a deliberately small Node.js TypeScript fixture with:

- a `main.ts` entry point;
- two imported modules;
- nested and recursive function calls;
- primitive parameters and return values;
- local variable initialization and reassignment;
- a shared object with a property mutation;
- an async function using `await` and a timer/promise;
- an exception path;
- one CommonJS build and one ESM build; and
- compiled JavaScript with source maps back to TypeScript.

The fixture must include an uninstrumented baseline and deterministic test inputs/outputs.

## 3. Experiments

### FSP-001 — DAP observer and debugger preservation

**Question:** Can the extension observe the target `js-debug` session and relevant DAP state while leaving normal debugging usable?

**Experiment:**

1. Create a minimal VS Code extension harness.
2. Register a tracker factory for the actual debug type used by the installed JavaScript debugger.
3. Log only allowlisted DAP message categories and metadata; do not log arbitrary values.
4. Start the fixture through the normal debugger.
5. Verify breakpoint, pause, continue, step-over, step-into, stack and variable inspection.
6. Record lifecycle and protocol events seen by the tracker.

**Pass criteria:** The tracker identifies the session and observes relevant DAP traffic; ordinary debugging controls behave the same as without the extension; the tracker does not mutate messages or destabilize the adapter.

### FSP-002 — Non-persistent launch bootstrap injection

**Question:** Can the extension start a supported flow-traced debug session while keeping the user's original launch configuration unchanged?

**Experiment:**

1. Read a supported Node `launch` configuration.
2. Clone it in memory.
3. Add a bootstrap argument to the Node runtime arguments without overwriting debugger-owned `NODE_OPTIONS`.
4. Start the cloned configuration through VS Code's debugging API.
5. Compare the original `.vscode/launch.json` bytes before and after.
6. Verify debugger attach, breakpoints and termination.

**Initial restriction:** Direct Node runtime launch only. npm/pnpm/yarn and attach scenarios are separate experiments.

**Pass criteria:** The target process loads the bootstrap; normal debugger behavior remains intact; no project configuration file is written or modified; failures are surfaced without silently falling back to false trace claims.

**Status (2026-12-04):** **PASS (within tested scope; process isolation PARTIALLY PASS)** — tested on Windows `win32 10.0.26100 x64`, Node `v26.13.1`, VS Code `1.149.0`, direct Node `launch`, `console: "internalConsole"`. Evidence recorded in `spike/fsp-002/REPORT.md` and `spike/fsp-002/results/comparison.json` (evidence baseline commit `c3331d4` on `spike/fsp-002-launch-bootstrap`); requires pre-launch bootstrap existence guard to fail open before `--require` injection. Process isolation was verified only for `child_process.spawnSync()` and an external sibling `spawnSync()` Node process (`child_process.spawn()`, `child_process.fork()`, `cluster`, and `worker_threads` remain untested, and `fork`/`cluster`/`worker_threads` inherit `process.execArgv` by default). FSP-003 remains unauthorized pending review.

### FSP-003 — Node module-hook compatibility

**Question:** Can a session-scoped Node bootstrap use the synchronous module load hook to transform selected application modules without breaking the loader chain?

**Experiment:**

1. Use the Node version matrix selected for the spike.
2. Register a synchronous `module.registerHooks()` load hook from a preload module.
3. Call the next loader first and transform only eligible workspace application modules.
4. Test CommonJS and ESM independently.
5. Exclude `node_modules`, built-ins and configured generated directories.
6. Test that another loader can be chained or that the conflict is detected safely.
7. Verify hook deregistration/disable and target process shutdown behavior.
8. Test worker-thread and child-process scoping: verify the bootstrap disables instrumentation in workers (registration via `--require`/`--import` propagates to worker threads by default) and record how child processes interact with js-debug auto-debugging. Run per tested Node line (26/24 primary; 22 experimental per the LTS tiering).

**Pass criteria:** The fixture runs with the same output and expected side effects; the bootstrap does not block ordinary debug startup; only eligible modules are transformed; conflicts fail safely. The API's Release Candidate status must be recorded as a product dependency risk.

**Status (2026-12-04):** **PARTIAL PASS** — exact Node `v26.13.1`, `v24.13.1`, and `v22.21.1` behavior is recorded in `spike/fsp-003/REPORT.md` and `spike/fsp-003/results/comparison.json`. CJS/ESM CLI behavior, filtering, chaining, failures, and deregistration passed. `spawn` isolation passed; `fork`/`cluster`/`worker_threads` showed inherited preload visibility and are not defensibly isolated. A corrected js-debug baseline-versus-hooked CJS retry passed on Node `v26.13.1`, mapping the breakpoint to original TypeScript and exercising debugger controls; Node `24`/`22` debugger lanes remain untested. FSP-004 remains unauthorized.

### FSP-004 — Minimal runtime instrumentation

**Question:** Can we instrument supported code and produce correct function and data-transfer events?

**Experiment:**

1. Compare a JavaScript AST transformation path with a TypeScript compiler transformation path.
2. Start with function entry/exit and argument/return capture only.
3. Add variable initialization/update and object mutation in separate test passes.
4. Ensure generated code preserves return values, thrown errors, `this`, recursion and supported async behavior.
5. Keep transformed code in memory; do not write into the source project.
6. Use the corrected runtime contract from `19` (envelope with origin, capture-completeness and correlation dimensions; version-qualified source identities baked in by the planner; call-occurrence identity; synthetic trace-gap records) and the `trace-protocol` module (ADR-018 through ADR-022).

**Pass criteria:** The exact expected event sequence and source IDs match fixture expectations; uninstrumented application outputs and intended side effects match baseline; unsupported syntax is skipped with a coverage notice.

**Status (2026-12-04):** **READINESS PREPARED; NOT AUTHORIZED FOR EXECUTION** — FSP-004 assessment is recorded in `spike/fsp-004/READINESS.md`. It defines the first four-event capture lane, fixture matrix, identity and correlation gates, boundedness constraints, failure behavior and test order. Execution requires separate explicit authorization.

**Execution Status (2026-12-05):** **PASS within the tested scope** — exact Node `v26.13.1`, `v24.13.1`, and `v22.21.1` CJS/ESM evidence is recorded in `spike/fsp-004/REPORT.md` and `spike/fsp-004/results/comparison.json`. Baseline/hooked CJS js-debug verification passed on Node `26.13.1` and is recorded in `spike/fsp-004/results/debugger-comparison.json`. Async, full mutation/variable capture, source-map composition, transport and Node 24/22 debugger lanes remain outside this pass.

### FSP-005 — Source-map composition and source navigation

**Question:** Can transformed runtime locations map back to the original `.ts` source accurately?

**Experiment:**

1. Compile fixture TypeScript with external source maps.
2. Transform the generated JavaScript and generate a new source map.
3. Compose maps to the original TypeScript.
4. Trigger events and breakpoints on transformed functions.
5. Verify file, line and column at each event.
6. Test nested/combined maps and map-missing behavior.

**Pass criteria:** All supported fixture event locations resolve to the expected TypeScript location within a documented tolerance; invalid maps produce an explicit unknown/generated location rather than a guessed location.

**Status (2026-12-04):** **READINESS PREPARED; NOT AUTHORIZED FOR EXECUTION** — FSP-005 assessment is recorded in `spike/fsp-005/READINESS.md`. It defines source-map generation/composition, path normalization, breakpoint, stack, stepping and stale-map evidence plans. Execution requires separate explicit authorization.

**Execution Status (2026-12-05):** **PASS within the tested CJS lane** — external and inline source-map modes preserved Node `22.21.1`, `24.13.1`, and `26.13.1` application output. A real js-debug baseline/external/inline suite passed on Node `26.13.1`; missing, malformed and stale states were classified explicitly. ESM and broader build-tool lanes remain untested.

### FSP-006 — Async context and invocation correlation

**Question:** Which promise/callback flows preserve causality using `AsyncLocalStorage`?

**Experiment:**

1. Trace nested synchronous calls.
2. Trace `async`/`await` and promise chains.
3. Trace timers and standard Node callbacks.
4. Test a custom thenable and callback API that may lose context.
5. Add `AsyncResource` only for an identified integration case.

**Pass criteria:** The harness correctly correlates the documented supported cases and reports unknown/incomplete context for unsupported cases. It must never attach a child invocation to a parent without evidence.

**Status (2026-12-04):** **READINESS PREPARED; NOT AUTHORIZED FOR EXECUTION** — FSP-006 assessment is recorded in `spike/fsp-006/READINESS.md`. It defines async-context, Promise, callback, timer, queue, cancellation and worker-boundary evidence rules. Execution requires separate explicit authorization.

**Execution Status (2026-12-05):** **PASS within the tested main-thread async lane** — Node `v26.13.1`, `v24.13.1`, and `v22.21.1` evidence records Promise, timer, emitter, microtask, exception, cancellation and worker-boundary behavior. Replay and sequence ordering passed. Custom thenable and worker cross-thread causality remain unknown rather than inferred.

### FSP-007 — Event transport, safety and backpressure

**Question:** Can high-frequency events be delivered locally without creating an unsafe or unbounded channel?

**Experiment:**

1. Create a session-scoped IPC endpoint (named pipe or Unix-domain socket).
2. Authenticate the runtime SDK using a one-time session token.
3. Validate all incoming payloads against a versioned schema.
4. Enforce message, event, queue and value-snapshot limits.
5. Disconnect the collector while the app is running.
6. Attempt malformed, oversized and unauthenticated messages.
7. Verify ordered delivery of the stream transport and the bounded deterministic reorder policy defined in `19` §7; measure the reorder window and set its implementation value from evidence rather than assumption. Exercise the version handshake and the fail-open incompatibility path (ADR-022).

**Pass criteria:** No unauthenticated message is accepted; queues remain bounded; the target application continues if visualization transport fails; a visible trace gap is recorded; cleanup removes endpoints and temporary resources.

**Status (2026-12-05):** **READINESS PREPARED; EXECUTION NOT STARTED** — FSP-007 readiness is recorded in `spike/fsp-007/READINESS.md`. It defines the threat model, named-pipe candidate, authentication, framing, validation, backpressure, reconnection, cleanup and security/performance evidence plan. Execution requires the separate Prompt 11 action.

**Execution Status (2026-12-05):** **PASS within the Windows named-pipe lane** — exact Node `v26.13.1` evidence is recorded in `spike/fsp-007/REPORT.md` and `spike/fsp-007/results/comparison.json`. Authentication, malformed/unknown/oversized rejection, bounded queue, burst drop, reconnect, gap diagnostics, cleanup and application usability passed. Unix sockets and Node 24/22 remain untested.

### FSP-008 — TypeScript compiler adapter comparison

**Question:** Which compiler API should power the source model across the TypeScript 6/7 transition?

**Experiment:**

1. Implement the minimum source-model extraction behind a compiler-neutral interface.
2. Test TypeScript 6 API via `@typescript/typescript6`.
3. Test TypeScript 7.1 Beta's new API for parsing, program construction, semantic queries and incremental update.
4. Test resource disposal and memory behavior.
5. Test the fixture's syntax and representative project references.
6. Record any missing transformation/emission features separately; static analysis does not require that the same API perform runtime transformation.

**Pass criteria:** A compiler adapter can build the required file/function/symbol model and update it incrementally for the selected compatibility lane. Beta API usage must remain isolated until stable.

**Status (2026-12-05):** **READINESS PREPARED; EXECUTION NOT STARTED** — FSP-008 assessment is recorded in `spike/fsp-008/READINESS.md`. It defines TypeScript 6/7.1 lanes, source identities, project/reference analysis, incremental supersession, static-versus-runtime separation and acceptance criteria. Execution requires the separate Prompt 13 action.

**Execution Status (2026-12-05):** **PASS within the TypeScript 5.9/6 compatibility lane** — exact evidence is recorded in `spike/fsp-008/REPORT.md` and `spike/fsp-008/results/comparison.json`. TypeScript 7.1.0-beta was isolated and lacks the legacy compiler surface used by the experiment. Project-reference app/shared, aliases, overload identity, diagnostics and model supersession passed.

### FSP-009 — Graph renderer and UI throughput

**Question:** Which rendering model supports the initial graph sizes and animated events without blocking the UI?

**Experiment:**

1. Generate deterministic graph fixtures at multiple node/edge/event scales.
2. Compare SVG, Canvas and hybrid Canvas + DOM/SVG overlay.
3. Test zoom, pan, search, selection, filtering, animation pause and reduced motion.
4. Measure frame responsiveness, memory and update latency.
5. Evaluate a worker for layout computation if the main thread becomes saturated.

**Pass criteria:** The UI remains responsive at a declared benchmark envelope; graph rendering is evidence-aware; users can reduce motion and inspect edges/values without depending on color alone.

**Status (2026-12-05):** **READINESS PREPARED; EXECUTION NOT STARTED** — FSP-009 assessment is recorded in `spike/fsp-009/READINESS.md`. It defines SVG/Canvas/hybrid prototype scope, evidence-aware semantics, trace-gap display, accessibility, performance metrics and acceptance criteria. Execution requires the separate Prompt 15 action.

**Execution Status (2026-12-05):** **PASS within the deterministic synthetic benchmark lane** — evidence is recorded in `spike/fsp-009/REPORT.md` and `spike/fsp-009/results/comparison.json`. SVG suited small fixtures; Canvas/hybrid performed better at medium/dense/stress scales. Real browser/webview, accessibility audit, layout-worker and Trace Store/Graph Engine integration remain untested.

### FSP-010 — Instrumentation overhead and behavior preservation

**Question:** What cost does each capture level add, and does it change application behavior?

**Experiment:**

1. Run the uninstrumented fixture repeatedly.
2. Run function-level capture repeatedly.
3. Run variable/data-flow capture repeatedly.
4. Run deep/selected capture repeatedly.
5. Compare execution time, memory, event count and output/side-effect assertions.
6. Include event-burst and dropped-transport scenarios.

**Pass criteria:** Measurements are repeatable and reported; no release threshold is invented before data; behavioral differences are investigated and documented; instrumentation levels have clearly stated costs.

**Status (2026-12-05):** **READINESS PREPARED; EXECUTION NOT STARTED** — FSP-010 readiness is recorded in `spike/fsp-010/READINESS.md`. It defines exact environment capture, benchmark lanes, workload tiers, metrics, threshold development rules and accepted outcomes. Execution requires separate explicit authorization.

**Execution Status (2026-12-05):** **PARTIAL PASS** — synthetic Node `v26.13.1` benchmarks measured overview/argument/mutation/deep/burst/storage/renderer behavior. Mutation and deep capture showed large stress-cliff overhead; burst drops stayed bounded. Real ordinary js-debug, combined visualization, Node 24/22 and long-running leak tests remain untested, and no release threshold is declared.

## 4. Required spike outputs

Each FSP must produce:

- experiment source code and fixture inputs;
- reproducible run instructions;
- observed logs and expected-vs-actual comparison;
- pass/fail/partial result;
- platform and version matrix;
- limitations and follow-up work;
- measured overhead where applicable; and
- recommendation for the relevant architecture decision record.

## 5. Architecture exit criteria

The architecture may be marked ready for first implementation feature specs when FSP-001 through FSP-006 pass for the chosen narrow compatibility lane, FSP-007 passes its security and boundedness checks, and FSP-008/009/010 have sufficient evidence to select stable implementation baselines and performance budgets.

A failed approach is a valid spike result. It should lead to a different documented design, not pressure to claim success.

## 6. Kiro workflow

This work is represented as a **Design-First Kiro spec** because the immediate goal is to validate a proposed technical architecture under strict runtime compatibility and performance constraints. The spec's `design.md` records the hypotheses and experiments; `requirements.md` defines spike acceptance criteria; `tasks.md` makes the experiments executable and trackable.

Kiro guidance: https://kiro.dev/docs/specs/best-practices/
