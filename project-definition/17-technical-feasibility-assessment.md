# 17 — Technical Feasibility Assessment

- **Assessment date:** 2026-12-05
- **Status:** Final feasibility decision: **CONDITIONALLY FEASIBLE; NOT IMPLEMENTATION-READY**
- **Purpose:** Decide which architecture assumptions are supported by current platform capabilities and identify the experiments required before production implementation.

## 1. Executive conclusion

The product is technically feasible as a **VS Code debugger companion with a separate runtime instrumentation channel**, provided that its first supported execution environment is deliberately constrained and that the product reports coverage honestly.

The existing VS Code JavaScript debugger should remain responsible for ordinary execution control. The extension can observe debugger lifecycle and DAP traffic through VS Code's public API. That channel is useful for session state, stopped/continued events, stack-related requests and paused-state inspection. It is not a continuous feed of every function call, assignment or object mutation.

Detailed data-flow evidence therefore requires instrumentation in the target Node.js process. A session-scoped preload and module transformation pipeline is the leading candidate. Node's `module.registerHooks()` can intercept and transform loaded module source, but the API is currently documented as Release Candidate. It must be validated against the active `js-debug` bootloader, both CommonJS and ESM, source maps, and other common loaders before it becomes a production dependency.

A second Inspector connection inside the target process is **not** the default tracing strategy. Node's Inspector documentation explicitly cautions that breakpoints with a same-thread session are not recommended. We should not add a competing Inspector client to a process already controlled by `js-debug` unless a focused experiment demonstrates safe coexistence and a compelling need.

## 2. Evidence and feasibility findings

| Area | Evidence from current platform documentation | Feasibility conclusion | Status |
|---|---|---|---|
| VS Code debug lifecycle | VS Code exposes debug-session start/termination events and debug-session APIs. | The extension can discover and correlate supported sessions. | Supported public API; prototype required |
| DAP observation | `DebugAdapterTracker` receives messages sent between VS Code and a debug adapter. The tracker is observational. | Use it as a debugger control/state observation channel, not a variable-assignment stream. | Supported public API |
| Paused-state variables | DAP describes a stopped → threads → stackTrace → scopes → variables request flow. Variable references are scoped to the suspended state. | Values can be inspected when paused; do not treat those references as durable trace objects. | Protocol-defined |
| Runtime instrumentation | Node's synchronous module hooks can customize module resolution/loading and can return transformed source. | A bootstrap plus module-load transformation is a plausible route for launched Node processes. | Candidate; per-line stability verified 2026-12-04 (docs v22.21.1, v24.13.1, v26.14.0): Release Candidate (1.2) on Node 24 (≥ 24.13.1) and 26; Active Development (1.1) on Node 22; release-lifecycle data from the official schedule checked 2026-12-04 |
| Second Inspector connection | Node documents a caveat that breakpoints with a same-thread Inspector session are not recommended. | Avoid a second Inspector session in the initial architecture. | Rejected as default; reopen only with evidence |
| Static TypeScript analysis | TypeScript provides program, source and semantic analysis APIs. TS 7.1 introduces a redesigned API. | A compiler adapter can provide the source model. Compiler-version strategy must account for the TS 6 → TS 7 transition. | Feasible; API selection open |
| TypeScript 7 API status | TypeScript 7.0 does not ship a programmatic API. TypeScript 7.1 Beta introduces `typescript/sync`, `typescript/async`, `typescript/fs`, and AST entry points. | Do not bind the system to a beta API without an adapter and compatibility tests. | Open / beta — re-verified 2026-12-04: 7.1 remains in beta (official devblogs latest post is the 2026-10-20 beta; npm `typescript@latest` resolves to 7.0.2); re-check before FSP-008 |
| Async context | Node `AsyncLocalStorage` is stable and propagates state through normal callbacks and promise chains. Node also documents cases of context loss. | Use it to correlate supported async continuations; mark gaps and custom callback integrations as incomplete. | Feasible with limits |
| Source maps | Node and `js-debug` support source-map-aware debugging; transformed source needs correct map composition. | Mapping transformed execution back to original TypeScript is feasible but must be proved with fixtures. | High-priority spike |
| Graph UI | VS Code Webviews support custom interfaces and host/webview messaging. | A React shell with a Canvas/SVG renderer is appropriate. | Feasible; scale benchmark required |

## 3. VS Code debugger integration findings

### 3.1 What the public API gives us

The extension can register a `DebugAdapterTrackerFactory` for a debug type. The tracker observes protocol messages sent by the adapter and messages sent to it. The extension can also observe debug-session lifecycle events and use the active `DebugSession` API.

This allows the product to:

- identify supported debug sessions;
- correlate session IDs and debug types;
- observe DAP request/response/event traffic;
- detect stop, continue, thread and termination transitions where present in the observed protocol messages;
- request supported paused-state information through the session API when justified; and
- keep its visualization lifecycle aligned with the underlying debugger.

The tracker is not a general-purpose adapter extension point. It must not be treated as a mechanism to inject arbitrary DAP messages or to change the adapter's behavior.

### 3.2 What DAP does not provide

DAP's normal variable inspection is demand-driven. When the program stops, the client obtains threads and stack frames; when a frame is inspected, the client requests scopes and then variables. References to scopes and variables are valid for the suspended state and must not be retained as if they represented permanent runtime object identities.

DAP therefore does not provide a reliable continuous stream of:

- every local-variable assignment;
- every expression evaluation;
- every object property mutation;
- every function invocation while execution is running; or
- every causal relationship across asynchronous callbacks.

**Architecture consequence:** DAP is the debugger control-plane observer and paused-state inspection channel. Detailed flow telemetry comes from the separately instrumented target process.

## 4. Runtime instrumentation findings

### 4.1 Candidate: Node preload plus synchronous module hooks

The current candidate is a small bootstrap module loaded before the application entry point. The bootstrap registers a synchronous `module.registerHooks()` load hook. The hook delegates to the next loader, filters eligible application modules, transforms the returned source in memory, and returns transformed code with a source map.

The transformation should initially target compiled JavaScript modules that already map to TypeScript through source maps. Direct execution of TypeScript source, custom transpilers, framework loaders and arbitrary bundlers are separate compatibility cases and must not be assumed to work automatically.

Benefits:

- avoids writing transformed source back into the user's project;
- can instrument modules as they are loaded;
- can potentially cover CommonJS and ESM through Node's module loading pipeline;
- allows the original `js-debug` adapter to remain the debugger; and
- can be enabled only for a selected launched session.

Risks and conditions:

- `module.registerHooks()` stability differs by release line (verified 2026-12-04 against the version-pinned docs): Release Candidate (Stability 1.2) on Node 24 (since v24.13.1) and Node 26; **Active Development (Stability 1.1)** on Node 22 (available since v22.15.0), with no RC backport to the 22 line;
- the asynchronous `module.register()` path is deprecated on the 25/26 lines (v25.9.0; runtime deprecation DEP0205 in v26.0.0) but remains non-deprecated on the supported LTS lines 22 and 24 — its documented separate-thread overhead and CommonJS caveats make it unsuitable for this product's CJS requirements regardless of availability, so it is at most a narrowly scoped compatibility option, not the fallback (the out-of-tree pre-instrumented build remains the fallback);
- Node 22 is in maintenance LTS until 2027-04-30 (EOL) — an Active-Development API on a short-runway line is an experimental tier, not a production target; Node 24 (maintenance, EOL 2028-04-30) and Node 26 (active LTS, EOL 2029-04-30) are the candidate primary tracing targets; Node 20/23/25 are EOL and Node 27 is alpha;
- load-hook ordering and chaining with `js-debug` and other user loaders must be tested; `--require`/`--import` registration propagates to worker threads by default, so the bootstrap must scope or disable instrumentation in workers, and js-debug auto-debugged child processes need explicit testing;
- module transformation adds load-time overhead;
- transforming application modules can alter timing and observable behavior;
- source maps must be composed from transformed JavaScript through any existing maps back to `.ts`;
- npm-script launch configurations and attach sessions require different integration paths; and
- worker threads, child processes, dynamic `eval`, native modules and code generated at runtime are not covered by the first support promise.

### 4.2 Alternative: out-of-tree pre-instrumented build

A second candidate is to produce instrumented runtime artifacts in a temporary directory outside the user's source tree and launch those artifacts under the existing debugger. This avoids depending on module hooks, but it can change path resolution, `__dirname`, asset lookup, package boundaries, and runtime behavior. It needs a separate compatibility spike and should not silently copy or rewrite project content.

### 4.3 Instrumentation library and event transport

Instrumented code calls a small runtime SDK. The SDK emits versioned, bounded events to the extension host over a session-scoped local IPC channel. The event channel is separate from stdout/stderr and from DAP transport.

The channel must:

- use a local named pipe or Unix-domain socket where supported;
- authenticate the session with an unpredictable one-time token;
- accept only bounded, schema-validated event messages;
- implement batching and backpressure;
- fail open for the application if the collector disappears (with an explicit coverage gap);
- never accept arbitrary code-execution commands from the extension host; and
- close and clean up when the session ends.

The exact cross-platform transport is an implementation choice for the spike; do not hard-code a TCP listener exposed beyond loopback.

## 5. TypeScript compiler API strategy

TypeScript's compiler tooling is in transition:

- TypeScript 7.0 is a native Go-based compiler release and does not expose a programmatic API.
- The TypeScript team's TypeScript 7.1 Beta announcement describes a new programmatic API with `typescript/sync`, `typescript/async`, `typescript/fs`, and AST entry points.
- The existing TypeScript 6 API remains available through the `@typescript/typescript6` compatibility package for tools that need programmatic access during the transition.

The product must therefore define a `CompilerAdapter` boundary. The source model, graph and event contracts must not depend on one concrete compiler API.

The feasibility spike will compare:

1. the TypeScript 6 API through the compatibility package; and
2. the TypeScript 7.1 Beta API where its current surface supports the required analysis.

The 7.1 Beta API must not be treated as a stable production dependency solely because it exists. The spike must specifically test parsing, program/project construction, symbol/type queries, incremental updates, disposal/resource handling, and support for the syntax used in the fixture matrix.

Runtime instrumentation and static analysis are separate responsibilities. The system should not assume that the static analyzer's API is also the best runtime source transformer.

## 6. Async correlation findings

`AsyncLocalStorage` is a suitable starting point for carrying invocation/correlation context through common promise and callback execution. It is not proof of complete causal tracking. Node documents context-loss scenarios, especially around callback APIs and custom thenables; `AsyncResource` can be used to associate context where appropriate.

The trace model must be able to represent:

- known parent invocation;
- known async resource/context;
- approximate correlation; and
- unknown or lost causal context.

A missing async edge must be visible as missing coverage, not replaced with a guessed causal connection.

## 7. Recommended first compatibility lane

The first trace-enabled lane should be intentionally narrow:

- VS Code Desktop;
- local workspace and local Node.js process;
- Node.js application launched directly by the `node` runtime executable through the existing JavaScript debugger;
- compiled JavaScript output with source maps back to TypeScript;
- project application files only, excluding dependencies and generated/vendor files by default;
- one process and main thread initially;
- CommonJS and ESM tested as separate cases; and
- explicit user opt-in to detailed runtime tracing.

Initially exclude from the trace-enabled support promise:

- attach to an already-running process that was not started with the bootstrap;
- npm/pnpm/yarn script launchers;
- ts-node, tsx and custom loader chains;
- bundler-specific runtime output without validated source-map behavior;
- worker threads and child processes;
- remote development targets; and
- complete capture of all writes, reads or data lineage.

These are sequencing decisions, not permanent product exclusions.

## 8. Decisions that are safe to carry forward

1. Keep the existing JavaScript debugger as the initial execution controller.
2. Use DAP observation for session state and paused inspection, not continuous data-flow telemetry.
3. Do not add a second Inspector session in the first implementation.
4. Keep runtime instrumentation separate from the static analyzer.
5. Keep compiler APIs behind a `CompilerAdapter` interface.
6. Make runtime events versioned, bounded, provenance-labelled and session-scoped.
7. Use local-only IPC and local-by-default data handling.
8. Preserve source-map provenance from transformed code to original TypeScript.
9. Use a React webview shell with a renderer abstraction; choose SVG/Canvas/WebGL through benchmarks.
10. Keep all support claims narrower than the verified compatibility matrix.

## 9. Sources consulted

- VS Code API reference: https://code.visualstudio.com/api/references/vscode-api
- VS Code debugger extension guide: https://code.visualstudio.com/api/extension-guides/debugger-extension
- DAP overview: https://microsoft.github.io/debug-adapter-protocol/overview
- DAP specification: https://microsoft.github.io/debug-adapter-protocol/specification
- Node.js Inspector API: https://nodejs.org/api/inspector.html
- Node.js module customization hooks: https://nodejs.org/api/module.html
- Node.js asynchronous context tracking: https://nodejs.org/api/async_context.html
- TypeScript 7.0 announcement: https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/
- TypeScript 7.1 Beta announcement: https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/
- Kiro spec best practices: https://kiro.dev/docs/specs/best-practices/

## 10. Re-verification record — 2026-12-04

Version-pinned facts re-verified on 2026-12-04 against official sources; exact tested versions are recorded separately from general platform support claims:

- Node.js `module.registerHooks()`: docs v22.21.1 — Stability 1.1 (Active Development, synchronous hooks); docs v24.13.1 — Stability 1.2 (Release Candidate since v24.13.1); docs v26.14.0 — Stability 1.2. No RC backport to the 22 line. (https://nodejs.org/docs/v22.21.1/api/module.html, https://nodejs.org/docs/v24.13.1/api/module.html, https://nodejs.org/docs/v26.14.0/api/module.html)
- Node.js `module.register()`: non-deprecated on 22 and 24; deprecated v25.9.0, runtime deprecation DEP0205 in v26.0.0; Node 27 removal status unverified (alpha).
- Node.js release lifecycle per the official schedule (https://github.com/nodejs/Release/blob/main/schedule.json): Node 22 maintenance, EOL 2027-04-30; Node 24 maintenance, EOL 2028-04-30; Node 26 active LTS, EOL 2029-04-30; Node 20/23/25 EOL; Node 27 alpha.
- TypeScript 7.1: still in beta — official devblogs latest announcement remains "Announcing TypeScript 7.1 Beta" (2026-10-20); npm `typescript@latest` resolves to 7.0.2 (checked 2026-12-04). `@typescript/typescript6` confirmed as the TS6 API compatibility package (`tsc6` binary). A 7.1.x RC milestone exists on the TypeScript GitHub tracker; no stable 7.1 release announcement found. Re-check immediately before FSP-008.
- DAP object-reference lifetime (suspended-state scoping) confirmed in the DAP overview; js-debug bootloader mechanism (`NODE_OPTIONS --require`) confirmed in the vscode-js-debug repository's COMMON_PROBLEMS.md; the VS Code Node.js debugging guide (updated 2026-12-02) states NODE_OPTIONS must be appended, never overwritten.

A beta or Release Candidate API is never described as stable anywhere in this document; the support matrix records tested version numbers, not general platform claims.

## 11. Spike validation record (incremental)

- **FSP-001 (2026-12-04, PASS):** Validated on Windows `win32 10.0.26100 (x64)`, Node `v26.13.1` (Node 26 active LTS line; §10 cites `v26.14.0` docs), VS Code `1.149.0`. `DebugAdapterTrackerFactory` passively observed `js-debug` (`pwa-node` parent/child sessions) without mutating DAP traffic or altering debugging controls (`spike/fsp-001/REPORT.md` @ `7090467`).
- **FSP-002 (2026-12-04, PASS within tested scope; process isolation PARTIALLY PASS):** Validated on Windows `win32 10.0.26100 (x64)`, Node `v26.13.1` (Node 26 active LTS line), VS Code `1.149.0`, direct Node `launch`, `console: "internalConsole"`. In-memory cloning of direct-Node `launch` configurations with `--require` in `runtimeArgs` (including Windows paths with spaces) loaded the bootstrap prior to application entry, preserved `NODE_OPTIONS` (`--max-old-space-size=512` and `js-debug` bootloader), preserved `.vscode/launch.json` byte-for-byte, and cleaned temporary files on termination/interruption (`spike/fsp-002/REPORT.md`, baseline evidence commit `c3331d4`). Pre-launch existence checking is required to fail open if the bootstrap file is missing. **Process-isolation boundary:** FSP-002 proved isolation only for `child_process.spawnSync()` and an external sibling `spawnSync()` Node process; `child_process.spawn()`, `child_process.fork()`, `cluster`, and `worker_threads` (where `--require` in `process.execArgv` can propagate by default) were **not tested**. Node `22`/`24`, macOS/Linux, attach configs, `npm`/`pnpm`/`yarn` launches, integrated/external terminals, ESM `--import`, and extension-host `SIGKILL` remain untested. FSP-003–FSP-010 remain unauthorized and untested.
- **FSP-003 (2026-12-04, PARTIAL PASS):** CLI behavior passed on Windows `win32 10.0.26100 x64`, VS Code `1.149.0`, TypeScript `5.9.3`, and exact Node versions `v26.13.1`, `v24.13.1`, and `v22.21.1`. Synchronous `module.registerHooks()` registration, CJS/ESM preservation, eligibility exclusions, loader chaining, fail-open behavior, deregistration, and remap modes were observed. `spawn` was isolated; `fork`, `cluster`, and `worker_threads` require explicit ownership scoping. A corrected retry passed baseline-versus-hooked CJS js-debug verification on Node `v26.13.1`: both sessions reached `pausePoint`, mapped to original `src/main.ts:10`, exposed stack/scopes/variables, and exercised next, step-in, continue, pause, continue and termination. Hooked debugger verification on Node `24`/`22` remains untested.
- **FSP-004 (2026-12-05, PASS within tested scope):** The disposable CJS/ESM AST-transform lane passed on Node `v26.13.1`, `v24.13.1`, and `v22.21.1`. Fixture output matched baseline, function entry/exit, argument binding, return, recursion, exception, object snapshot/mutation, redaction, sequence and process ownership evidence were recorded. Baseline/hooked CJS js-debug verification passed on Node `26.13.1`. Async context, transport, source-map composition, full mutation/variable capture and Node 24/22 debugger controls remain untested or deferred.
- **FSP-005 (2026-12-05, PASS within the tested CJS lane):** External and inline source-map modes preserved application output on exact Node `v26.13.1`, `v24.13.1`, and `v22.21.1`. On Node `26.13.1`, actual js-debug baseline/external/inline sessions each reached the original `nested` breakpoint, mapped to `src/main.ts:2`, exposed stack/scopes and completed next/step/pause/continue controls. Missing, malformed and stale states were classified as `generated-only`, `unresolved` and `stale-map`. ESM, Node 24/22 debugger lanes and broader build-tool fixtures remain untested.
- **FSP-006 (2026-12-05, PASS within the tested main-thread lane):** Exact Node `v26.13.1`, `v24.13.1`, and `v22.21.1` fixtures observed Promise lifecycle, timer/Emitter context, microtasks, exceptions and cancellation with deterministic sequence/replay. Custom thenable Promise/async context and worker cross-thread parent remained unknown and emitted no fabricated edge.
- **FSP-007 (2026-12-05, PASS within the Windows named-pipe lane):** Node `v26.13.1` evidence verified local-only named-pipe delivery, authentication, schema/size rejection, bounded queues, burst backpressure/drop gaps, reconnect, cleanup and target-app usability. Unix-domain sockets, Node 24/22 transport clients and real VS Code/webview integration remain untested.
- **FSP-008 (2026-12-05, PASS within the TypeScript 5.9/6 compatibility lane):** exact TypeScript `5.9.3` and `6.0.3` evidence extracted files, nested functions, classes, overloads, aliases, project-reference app/shared projects and syntax/semantic diagnostics; source identities were version-qualified and static relations remained static. TypeScript `7.1.0-beta` exposed a redesigned API and lacked the legacy program surface, so beta remains isolated and unsupported for the initial adapter lane.
- **FSP-009 (2026-12-05, PASS within the deterministic synthetic benchmark lane):** SVG, Canvas and Hybrid benchmarks tested 50/100 through 5,000/25,000 nodes/edges. Evidence-aware semantics and replay/accessibility contracts passed. Canvas or Hybrid is preferred at medium/dense/stress scales, while SVG is viable for small graphs. Real browser/webview, accessibility audit and layout-worker behavior remain untested.
- **FSP-010 (2026-12-05, PARTIAL PASS):** synthetic Node `v26.13.1` benchmarks measured normal, overview, argument, mutation, deep, burst, storage and renderer lanes. Overview/argument showed 15.8%/95.4% stress overhead, mutation/deep showed ~6639%/~6027% stress overhead, and 100K burst drops remained bounded. Real js-debug, combined visualization, Node 24/22, long-run leak and final threshold approval remain untested.
