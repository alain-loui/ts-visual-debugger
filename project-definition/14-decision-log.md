# 14 — Decision Log

This log records the current baseline and prevents provisional design choices from being mistaken for proven facts. Add new entries rather than silently rewriting the history of a material decision.

## ADR-000 — Establish the product-definition baseline

- **Status:** Accepted
- **Date:** 2026-12-04
- **Decision:** Keep product definition and system-level requirements in `project-definition/`; keep Kiro steering, feature specs and hooks under `.kiro/` according to their distinct purposes.
- **Reason:** Avoid competing sources of truth and follow Kiro's documented project organization.

## ADR-001 — Product direction

- **Status:** Accepted as product direction
- **Decision:** Build a VS Code TypeScript debugging extension that visualizes observed data movement and execution relationships across the codebase with an animated graph, event history and inspection.
- **Reason:** This is the central user need and product vision established for the project.

## ADR-002 — Initial runtime target

- **Status:** Baseline; support details open
- **Decision:** Start with Node.js applications written in TypeScript.
- **Reason:** Provides a constrained first runtime environment for feasibility and compatibility work.
- **Not implied:** Universal Node.js support, browser support or support for every bundler/module system.

## ADR-003 — Debugger integration strategy

- **Status:** Provisional
- **Decision:** Begin by complementing the existing VS Code JavaScript/Node.js debugger rather than immediately building an independent debugger adapter.
- **Reason:** Avoid rebuilding execution control before proving that the companion architecture is insufficient.
- **Validation:** Determine available DAP/debug APIs, runtime instrumentation coexistence and preservation of normal debugger behavior.

## ADR-004 — Static analysis approach

- **Status:** Preferred baseline; validate during spike
- **Decision:** Use the TypeScript Compiler API for initial TypeScript source analysis.
- **Reason:** It provides compiler-level source and symbol information suitable for building a source model.
- **Validation:** Project references, incremental analysis, scale and source mapping.

## ADR-005 — Visualization host

- **Status:** Preferred baseline; validate during spike
- **Decision:** Use a VS Code webview for the custom interactive graphical interface.
- **Reason:** The required animated graph, timeline and inspectors need more flexible UI rendering than basic tree views alone.
- **Validation:** Webview security, performance, accessibility and messaging.

## ADR-006 — Initial architecture style

- **Status:** Accepted baseline
- **Decision:** Start as a modular TypeScript extension with explicit subsystem boundaries. Do not introduce microservices by default.
- **Reason:** The product's initial deployment is local to VS Code and the target runtime; avoid unnecessary operational complexity.

## ADR-007 — Whole-codebase and focused visualization

- **Status:** Accepted product requirement
- **Decision:** Provide both a whole-codebase structural overview and focused runtime exploration.
- **Reason:** The product's distinguishing purpose is to connect observed data movement to the broader codebase, while retaining a usable view for active execution.

## ADR-008 — Kiro artifact staging

- **Status:** Accepted
- **Decision:** Create authoritative project-definition documents and valid steering files now. Defer feature specs until feature requirements and technical approaches are ready. Defer executable hooks until actual project scripts and safe triggers exist.
- **Reason:** Kiro feature specs have a requirements → design → tasks workflow; hooks execute commands or prompts and should not be invented before their actions can be validated.

## Decision process for future entries

Each new decision should state: ID, title, status, date, context, decision, alternatives considered, consequences, validation evidence and affected requirements/documents. Use `Proposed`, `Accepted`, `Superseded` or `Rejected` consistently.

**Status vocabulary for technical-correctance decisions (ADR-018 onward):**

- **Proposed — design complete:** the engineering design is finished and internally consistent but has not been ratified by the product owner. No production implementation may cite it as approved.
- **Accepted (design):** ratified by the product owner as the design baseline. Not proof of experimental validation.
- **Validated:** supported by feasibility-spike evidence; the entry records the experiment and result.
- Documented design acceptance is never experimental proof, and no decision is marked Validated without recorded evidence.

## ADR-009 — DAP is the debugger observation channel, not the full trace source

- **Status:** Accepted
- **Date:** 2026-12-04
- **Context:** VS Code exposes a read-access `DebugAdapterTracker`; DAP variable inspection occurs through a stopped-session request flow.
- **Decision:** Use DAP/debug-session APIs for lifecycle, control-state observation and paused-state inspection. Obtain continuous detailed data-flow events from a separate runtime instrumentation channel.
- **Reason:** DAP does not expose every assignment or data transfer as a continuous stream.
- **Consequences:** Instrumentation is a distinct subsystem with its own event schema, transport, failure handling and privacy controls.

## ADR-010 — Do not attach a second Inspector session by default

- **Status:** Accepted
- **Date:** 2026-12-04
- **Context:** The existing JavaScript debugger already controls the target runtime. Node documentation warns that breakpoints with a same-thread Inspector session are not recommended.
- **Decision:** The initial trace architecture will not create a second `inspector.Session` or Inspector WebSocket client.
- **Reason:** Avoid competing runtime/debug-protocol control and potential breakpoint interference.
- **Revisit condition:** A focused experiment proves coexistence and demonstrates capabilities that cannot be delivered through code instrumentation.

## ADR-011 — Runtime instrumentation uses a separate target-process channel

- **Status:** Proposed; feasibility validation required
- **Date:** 2026-12-04
- **Decision:** Evaluate a session-scoped Node preload plus module instrumentation and authenticated local IPC. `module.registerHooks()` is the leading load-hook candidate, not yet a production commitment.
- **Reason:** It can potentially transform eligible modules in memory while preserving source files and keeping DAP separate.
- **Validation:** CommonJS/ESM behavior, loader ordering, js-debug coexistence, source-map composition, application semantics, failure handling and performance.

## ADR-012 — Compiler APIs are hidden behind an adapter

- **Status:** Accepted
- **Date:** 2026-12-04
- **Decision:** Static analysis will depend on a compiler-neutral `CompilerAdapter`. Evaluate the TypeScript 6 compatibility API and TypeScript 7.1 Beta API separately.
- **Reason:** TypeScript 7.0 has no programmatic API, while TypeScript 7.1 introduces a redesigned API that is in beta according to the latest official announcement reviewed.
- **Consequences:** Compiler-specific nodes/types must not leak into the graph/event domain. Runtime source transformation is evaluated independently.

## ADR-013 — First trace-enabled launch lane is narrow

- **Status:** Accepted as sequencing decision
- **Date:** 2026-12-04
- **Decision:** First target local VS Code Desktop, direct Node `launch`, compiled JavaScript with source maps to TypeScript, one process/main thread, and separately validated CommonJS/ESM.
- **Reason:** Avoid claiming compatibility with npm launchers, attach sessions, custom loaders, workers and bundlers before tests exist.
- **Consequences:** Broader environments remain planned compatibility expansions, not permanent product exclusions.

## ADR-014 — Runtime telemetry uses local authenticated IPC

- **Status:** Proposed; feasibility validation required
- **Date:** 2026-12-04
- **Decision:** Evaluate session-scoped named pipes/Unix-domain sockets with one-time authentication, schema validation, bounded messages and backpressure.
- **Reason:** Keep source/runtime values local and separate trace telemetry from stdout/stderr and DAP.
- **Validation:** Cross-platform behavior, endpoint permissions, spoofing resistance, queue bounds, reconnect/cleanup and overhead.

## ADR-015 — Compiler source model, runtime evidence and graph are independent layers

- **Status:** Accepted
- **Date:** 2026-12-04
- **Decision:** Keep static source entities, runtime events, correlation and graph projections as separate versioned models.
- **Reason:** Preserve the distinction between possible code relationships and relationships actually observed during a session.

## ADR-016 — Graph renderer remains a benchmark decision

- **Status:** Proposed
- **Date:** 2026-12-04
- **Decision:** Use React for the UI shell and evaluate SVG, Canvas and hybrid rendering for the graph surface.
- **Reason:** Dynamic animated graphs can be event- and edge-heavy; the correct renderer depends on measured graph scale and interaction latency.

## ADR-017 — First Kiro spec uses Design-First for feasibility

- **Status:** Accepted
- **Date:** 2026-12-04
- **Decision:** Create `.kiro/specs/001-runtime-observation-feasibility/` as a Design-First spec with design, requirements and tasks artifacts.
- **Reason:** The immediate work is to test a proposed architecture and strict runtime constraints before committing the first production feature scope.
- **Reference:** https://kiro.dev/docs/specs/best-practices/

## ADR-018 — Four independent semantic dimensions replace the single coverage enum

- **Status:** Accepted (design; implementation validation pending)
- **Date:** 2026-12-04 (ratified by product owner 2026-12-04; consistency amendment same date)
- **Context:** The original `19` envelope used one `coverage` field (`observed|partial|inferred`) that could not express the four evidence classes, conflated capture completeness with correlation, and left `static`/`unavailable` unrepresentable. The technical design review (D-01, D-08, D-13) and the earlier audit (F-01, F-08) confirmed the defect but warned against merging concepts into a single enum.
- **Decision:** Record **origin**, **evidence class** (graph layer only), **capture completeness** and **per-target correlation** are four independent dimensions with the placements defined in `19` §3. **Consistency amendment:** graph relationship evidence classes are exactly `observed`, `static` and `inferred`; `unavailable` is exclusively a coverage/diagnostic state, never a relationship evidence class. An observed event with unknown correlation stays observed; a static relationship never appears on runtime records; `unavailable` is expressed only through coverage/diagnostic records.
- **Alternatives considered:** one merged enum (rejected: conflates concerns); three dimensions (rejected: completeness and correlation degrade independently).
- **Consequences:** The envelope grows correlation and completeness fields; the graph layer computes evidence class; coverage records become a defined family.
- **Validation required:** invariants in `19` §13 (evidence preservation, incomplete observations, unknown correlation).
- **Affected:** `19` §3, `18` §10, `05` §4, FR-031, NFR-021.

## ADR-019 — Identifier ownership, composite scopes and the source-identity algorithm

- **Status:** Accepted (design; implementation validation pending)
- **Date:** 2026-12-04
- **Context:** The identifier table lacked minting, ownership, scope and lifetime rules; `callOccurrenceId` was referenced but undefined; `processId` risked relying on OS PIDs; source identity had no algorithm for overloads, anonymous functions or multi-root workspaces (D-02, D-04, D-09, B-04).
- **Decision:** The ownership table and rules in `19` §4: all runtime identities are scoped to `(sessionId, processId)`; `processId` derives from a launcher-issued instance token, not the PID alone; `objectId` identifies a live object only and is never reassigned after GC; `sourceEntityId` is the version-qualified pair `(sourceModelVersion, localId)` with the lexical-path + discriminator algorithm; `callOccurrenceId` is minted per executed call expression and links caller invocation, call-site entity, callee invocation, argument transfers and parameter bindings, with unsupported patterns labeled, not approximated. Cross-version identity stability is explicitly not promised.
- **Alternatives considered:** offset/span-based identity (rejected: unstable across edits); unqualified symbol names (rejected: collide across files/overloads).
- **Consequences:** Instrumentation planner must bake identities and model versions into instrumented code; analyzer owns a minting contract behind the `CompilerAdapter`.
- **Validation required:** uniqueness/recursion/call-occurrence invariants; overload discriminator minting in FSP-008.
- **Affected:** `19` §4, `18` §8–§9, FR-028, FR-030, FR-032, NFR-020.

## ADR-020 — Source-model version handoff, supersession and bounded retention

- **Status:** Accepted (design; implementation validation pending)
- **Date:** 2026-12-04
- **Context:** Events embed a `sourceModelVersion` the target must know, but no handoff existed; mid-session workspace edits could cause silent reinterpretation of historical events (D-03, D-16, B-9).
- **Decision:** The seven-step handoff lifecycle and supersession policy in `19` §5: the analyzer publishes immutable, uniquely versioned models; the planner bakes identities and versions into instrumented code; the bootstrap receives the metadata; events resolve against their own version; re-resolution across versions is explicit (`resolved-across-model-version`, original retained); model-version retention is bounded with an eviction notice; original event identity and version are immutable after ingest.
- **Alternatives considered:** always re-resolve against the current model (rejected: silent reinterpretation); unlimited model history (rejected: unbounded memory).
- **Consequences:** The host must retain and index historical model versions within limits.
- **Validation required:** supersession invariant tests; planner handoff exercised in FSP-004.
- **Affected:** `19` §5, `18` §8–§9, FR-030, NFR-002, NFR-022.

## ADR-021 — Synthetic trace-gap records are a first-class coverage contract

- **Status:** Accepted (design; implementation validation pending)
- **Date:** 2026-12-04
- **Context:** Trace gaps were a paragraph with no creator, cause taxonomy, range, certainty or authentication rules (D-11); transport interruption was at risk of being equated with proven event loss; unauthenticated traffic risked session attribution.
- **Decision:** The trace-gap contract in `19` §6: creators limited to SDK, ingress and supervisor with required evidence; a confirmed/uncertain certainty distinction (transport interruption is not proven loss); open-ended ranges for unknown extent; optional estimated lost count; authenticated session/process association only; ordering and persistence in the trace store; and the invariant that a gap never creates an execution occurrence, call, transfer or graph relationship, and nothing is synthesized to fill a gap.
- **Alternatives considered:** infer gaps from sequence holes only (rejected: misses non-transport causes); treat all disconnects as loss (rejected: unproven).
- **Consequences:** Ingress and supervisor gain gap-emission responsibilities; the diagnostics service aggregates them.
- **Validation required:** FSP-007 negative and disconnect tests; gap-injection invariant test.
- **Affected:** `19` §6, `18` §4/§14, FR-053, NFR-002, R-18.

## ADR-022 — Minimal shared `trace-protocol` module; webview consumes a separate presentation contract

- **Status:** Accepted (design; implementation validation pending)
- **Date:** 2026-12-04
- **Context:** No packaging path existed for the schema in the target process; `shared/` served host and webview only; the webview risked consuming the raw runtime protocol (D-15, B-3).
- **Decision:** A minimal `trace-protocol` module shared by the target SDK and host ingress: envelope, discriminated payload unions, framing, handshake, version negotiation; zero runtime dependencies; no VS Code or extension-host imports; independently versioned (`protocolVersion` governs the channel, `schemaVersion` governs additive payload evolution); bundled into the single-file bootstrap. The webview consumes a separate validated presentation contract and never the runtime event protocol. Handshake incompatibility disables SDK emission (fail-open) and records a coverage notice; the debugged application is never terminated.
- **Alternatives considered:** webview consuming raw events (rejected: unvalidated domain leakage); duplicating the schema per consumer (rejected: drift risk).
- **Consequences:** Two contracts with one owner; bootstrap bundling must be self-contained (no dynamic imports).
- **Validation required:** FSP-007 handshake/negative tests; bootstrap bundling in FSP-002/003.
- **Affected:** `19` §10–§11, `18` §10, `09` §6, NFR-034, NFR-042.

## ADR-023 — Trace Store owns history; Graph Engine owns cursor projection

- **Status:** Accepted (design; implementation validation pending)
- **Date:** 2026-12-04
- **Context:** Replay/history ownership overlapped between the Graph Engine and Trace Store (D-17, B-5).
- **Decision:** The Trace Store owns retained event history and checkpoints; the Graph Engine derives graph state at a cursor from a store prefix (checkpoints accelerate, never replace); the timeline cursor is presentation state. Replay satisfies `replay(prefix) == rebuild(prefix)`; checkpoint eviction changes cost, not results.
- **Alternatives considered:** graph-owned history (rejected: couples retention to projection); store-owned projection (rejected: store gains domain semantics).
- **Consequences:** Single source of truth for history; graph remains derivable and UI-independent.
- **Validation required:** replay-consistency property test.
- **Affected:** `19` §12, `18` §4/§12, FR-034, FR-045, NFR-022, NFR-041.

## ADR-024 — DAP inspection is a separate host-side snapshot family, removed from the runtime protocol

- **Status:** Accepted (design; implementation validation pending); implementation deferred
- **Date:** 2026-12-04
- **Context:** `capture.method: "dap-inspection"` was reserved with no converting component (D-14, B-2); DAP inspection is demand-driven and suspended-state-scoped and must not be presented as continuous telemetry.
- **Decision:** `dap-inspection` is removed from the runtime event protocol's origin enumeration in the initial implementation. On-demand DAP inspection is represented as a separate host-side **inspection-snapshot** record family: suspended-state-scoped, never linked to durable object identities, never animated as runtime flow. A named DAP-inspection adapter is deferred until a production feature spec requires it.
- **Alternatives considered:** keep the enum value with a stub converter (rejected: implies capability); treat DAP inspection as events (rejected: misrepresents demand-driven inspection).
- **Consequences:** The runtime protocol's origin enum is `instrumentation | synthetic` only; the spike needs no DAP converter.
- **Validation required:** none for the spike; production spec must define the snapshot family before implementation.
- **Affected:** `19` §2/§3, `18` §7.2, FR-003, ADR-009.

## ADR-025 — Architecture baseline ratified; FSP-001/FSP-002 completed; FSP-003 authorized

- **Status:** Accepted
- **Date:** 2026-12-04 (updated 2026-12-04 for FSP-003 authorization)
- **Context:** ADR-018 through ADR-024 completed the runtime-model correction pass and the final contract-consistency pass. The product owner reviewed the decision summaries, the correction reports and the cross-document consistency audit, authorized and accepted FSP-001 (`7090467`) and FSP-002 (`c3331d4` / `ca12e31` within tested scope), and authorized FSP-003.
- **Decision:** ADR-018 through ADR-024 remain ratified as design decisions with status `Accepted (design; implementation validation pending)` (with ADR-024 implementation deferred). Documents 05, 14, 17, 18, 19 and 20 constitute the approved architectural baseline.
  - **FSP-001 (DAP Observer and Debugger Preservation):** **PASS** (`spike/fsp-001-dap-observer` @ `7090467`, Node `v26.13.1` historical baseline).
  - **FSP-002 (Non-persistent Launch Bootstrap Injection):** **PASS within tested scope; process isolation PARTIALLY PASS** (`spike/fsp-002-launch-bootstrap` @ `c3331d4` / close-out `ca12e31`, Node `v26.13.1` historical baseline).
  - **FSP-003 (Node Module-Hook Compatibility):** Explicitly authorized for execution on `2026-12-04` with authorized compatibility matrix: **Node.js 26** (required primary target), **Node.js 24** (required primary target), and **Node.js 22** (experimental compatibility target).
  - **FSP-004 onward:** Not authorized; require separate explicit authorization after FSP-003 review.
- **Alternatives considered:** ratifying with implementation validation (rejected: no evidence exists yet); deferring all experimentation (rejected: the architecture explicitly gates on spike evidence); authorizing multiple FSPs simultaneously (rejected: sequential gated validation).
- **Consequences:** Settled design questions may not be reopened without new contradictory evidence. Ratification confers no experimental validation and no production-implementation authorization; the distinction between design acceptance, experimental validation and production readiness is binding.
- **Validation evidence:** FSP-001 **PASS** (`spike/fsp-001/REPORT.md` @ `7090467`). FSP-002 **PASS within tested scope (process isolation PARTIALLY PASS)** (`spike/fsp-002/REPORT.md` @ `c3331d4` / `ca12e31`). FSP-003 outcomes will be recorded per tested Node.js major version against `20-feasibility-spike-plan.md` pass criteria.
- **Affected:** all project-definition documents, `.kiro/specs/001-runtime-observation-feasibility/`.

## ADR-025 — FSP-003 execution record

- **Status:** Accepted (evidence record)
- **Date:** 2026-12-04
- **Context:** FSP-003 was authorized as a disposable module-hook feasibility experiment on Windows for Node 26, 24, and 22.
- **Decision:** Record FSP-003 as **PARTIAL PASS**. Preserve `module.registerHooks()` as a constrained implementation candidate; do not promote it to a production commitment or mark ordinary js-debug preservation complete.
- **Evidence:** `spike/fsp-003/REPORT.md` and `spike/fsp-003/results/comparison.json`. Tested Node patch versions: `v26.13.1`, `v24.13.1`, and `v22.21.1`; VS Code `1.149.0`; TypeScript `5.9.3`; Windows `win32 10.0.26100 x64`.
- **Confirmed:** synchronous hook availability, CJS/ESM CLI preservation, eligibility exclusions, secondary-loader chaining, conflict fail-open behavior, deregistration, missing-preload failure, and remap modes.
- **Partial:** `worker_threads`, `fork`, and `cluster` inherited preload propagation is documented rather than isolated. Hooked js-debug baseline-versus-hooked CJS verification passed on Node `v26.13.1` after a breakpoint-suite retry; Node `24`/`22` debugger lanes remain untested.
- **Consequences:** FSP-004 remains unauthorized until owner review of this partial result.

## ADR-026 — FSP-004 Runtime Event Capture Evidence

- **Status:** Accepted (evidence record)
- **Date:** 2026-12-05
- **Context:** FSP-004 was explicitly authorized after FSP-004 readiness review.
- **Decision:** Record FSP-004 as **PASS within the tested direct-call, CJS/ESM, main-thread event-capture lane**. Do not promote the experiment harness to production.
- **Evidence:** `spike/fsp-004/REPORT.md`, `spike/fsp-004/results/comparison.json`, and `spike/fsp-004/results/debugger-comparison.json`.
- **Confirmed:** in-memory AST transformation, invocation lifecycle, call relationships, recursion, exceptions, object snapshots, mutations, redaction, sequencing, trace-gap correction and CJS/ESM baseline parity on Node `26.13.1`, `24.13.1`, and `22.21.1`; baseline/hooked CJS js-debug controls on Node `26.13.1`.
- **Limitations:** no production IPC, async/promise instrumentation, full variable capture, source-map composition or Node 24/22 js-debug lane.
- **Consequences:** FSP-005 and later experiments remain separately gated.

## ADR-027 — FSP-005 Source-Map Evidence

- **Status:** Accepted (evidence record)
- **Date:** 2026-12-05
- **Context:** FSP-005 was explicitly authorized after source-map readiness review.
- **Decision:** Record FSP-005 as **PASS within the tested CJS external/inline source-map lane**. Do not claim universal build-tool or ESM compatibility.
- **Evidence:** `spike/fsp-005/REPORT.md`, `spike/fsp-005/results/comparison.json`, and `spike/fsp-005/results/debugger-comparison.json`.
- **Confirmed:** external and inline map modes preserve Node `22.21.1`, `24.13.1`, and `26.13.1` application output; real js-debug breakpoint, stack, scope, next/step/pause/continue behavior passed for baseline, external and inline CJS sessions on Node `26.13.1`.
- **Limitations:** missing/malformed/stale states have CLI evidence only; ESM, Node 24/22 debugger lanes, bundlers, stale source edits and cross-model re-resolution remain untested.
- **Consequences:** FSP-006 remains separately gated.

## ADR-028 — FSP-006 Async Correlation Evidence

- **Status:** Accepted (evidence record)
- **Date:** 2026-12-05
- **Context:** FSP-006 was explicitly authorized after async-correlation readiness review.
- **Decision:** Record FSP-006 as **PASS within the tested in-process main-thread async lane**. Do not claim universal async causality.
- **Evidence:** `spike/fsp-006/REPORT.md`, `spike/fsp-006/results/comparison.json`, and exact per-Node result files.
- **Confirmed:** Promise lifecycle, direct async context, timers, EventEmitter callbacks, microtasks, exceptions, cancellation and deterministic replay on Node `26.13.1`, `24.13.1`, and `22.21.1`.
- **Limitations:** custom thenables and worker cross-thread parents remain unknown; I/O callbacks, child/cluster workers, `AsyncResource`, transport gaps and full replay projection remain untested.
- **Consequences:** FSP-007 remains separately gated.

## ADR-029 — FSP-007 Secure and Bounded Transport Evidence

- **Status:** Accepted (evidence record)
- **Date:** 2026-12-05
- **Context:** FSP-007 was explicitly authorized after transport readiness review.
- **Decision:** Record FSP-007 as **PASS within the Windows named-pipe, Node 26 harness lane**. Do not claim cross-platform or production transport readiness.
- **Evidence:** `spike/fsp-007/REPORT.md` and `spike/fsp-007/results/comparison.json`.
- **Confirmed:** local-only named-pipe endpoint, token/session/process binding, malformed/unknown/oversized rejection, bounded queue, burst drop gap, reconnect, cleanup and target-app usability.
- **Limitations:** Unix-domain sockets, Node 24/22 transport clients, real extension-host/webview integration and production replay/token lifecycle remain untested.
- **Consequences:** FSP-008 remains separately gated.

## ADR-030 — FSP-008 Compiler API Evidence

- **Status:** Accepted (evidence record)
- **Date:** 2026-12-05
- **Context:** FSP-008 was explicitly authorized after compiler-adapter readiness review.
- **Decision:** Record FSP-008 as **PASS within the TypeScript 5.9/6 compatibility lane**. Keep TypeScript 7.1 Beta isolated behind an adapter until a stable API is available.
- **Evidence:** `spike/fsp-008/REPORT.md` and `spike/fsp-008/results/comparison.json`.
- **Confirmed:** TypeScript `5.9.3` and `6.0.3` source models, nested/class/function/overload identities, aliases, project-reference app/shared projects, syntax/semantic diagnostics and model supersession.
- **Limitations:** TypeScript `7.1.0-beta` lacks the legacy `createProgram/readConfigFile` surface used by the experiment; incremental compiler-update APIs, anonymous-discriminator breadth, resource-GC and large-project benchmarks remain untested.
- **Consequences:** FSP-009 remains separately gated.

## ADR-031 — FSP-009 Visual Renderer Evidence

- **Status:** Accepted (evidence record)
- **Date:** 2026-12-05
- **Context:** FSP-009 was explicitly authorized after renderer readiness review.
- **Decision:** Record FSP-009 as **PASS within a deterministic synthetic benchmark lane**. Do not commit a production renderer choice without real browser/webview evidence.
- **Evidence:** `spike/fsp-009/REPORT.md` and `spike/fsp-009/results/comparison.json`.
- **Confirmed:** evidence-aware fixtures, trace-gap semantics, deterministic replay projection and SVG/Canvas/Hybrid scale measurements.
- **Limitations:** real React/webview/GPU/browser, layout-worker, screen-reader and VS Code theme/CSP behavior remain untested.
- **Consequences:** FSP-010 remains separately gated.

## ADR-032 — FSP-010 Overhead and Stability Evidence

- **Status:** Accepted (evidence record)
- **Date:** 2026-12-05
- **Context:** FSP-010 was completed after readiness preparation.
- **Decision:** Record FSP-010 as **PARTIAL PASS**. Mutation/deep capture is a measured stress cliff and must be bounded or excluded until real integration evidence narrows the cost.
- **Evidence:** `spike/fsp-010/REPORT.md` and `spike/fsp-010/results/comparison.json`.
- **Confirmed:** repeatable normal/overview/argument/mutation/deep synthetic lanes, 100K burst queue bounds, stable checksums, synthetic storage/renderer measurements and explicit cliff verification.
- **Limitations:** no real js-debug benchmark, no real combined visualization lane, no Node 24/22 benchmark, no long-run leak test and no final threshold approval.
- **Consequences:** phase feasibility is not yet complete; Prompt 17 requires review of FSP-001 through FSP-010 evidence and may remain blocked until thresholds and missing integration evidence are resolved.

## ADR-033 — Final Feasibility Decision

- **Status:** Proposed for owner review
- **Date:** 2026-12-05
- **Context:** FSP-001 through FSP-010 evidence is complete through their distinct scopes.
- **Decision:** The architecture is **CONDITIONALLY FEASIBLE; NOT IMPLEMENTATION-READY**. Production implementation is not authorized. Only planning/specification or a future owner-authorized narrow implementation baseline may proceed.
- **Required narrow lane:** Windows x64, VS Code Desktop, direct Node launch, Node 26.13.1, CJS and separately gated ESM, overview/argument capture, local named-pipe candidate, TypeScript 5.9/6 adapter and explicit process/worker exclusions.
- **Blockers:** real combined js-debug/instrumentation benchmark, real named-pipe integration, Node 24/22 and ESM debugger/source-map evidence, process/thread isolation, real browser/webview/renderer evidence, mutation/deep thresholds and real long-run memory/cleanup evidence.
- **Consequences:** Prompt 18 may be authorized only for implementation-baseline planning; Prompt 21 production implementation remains blocked.

## ADR-034 — Production Implementation Baseline

- **Status:** Accepted (baseline planning; implementation deferred)
- **Date:** 2026-12-05
- **Context:** The owner authorized progression to Prompt 18 after Prompt 17.
- **Decision:** Create a clean implementation baseline for planning/specification only. No production feature code or dependency scaffold is authorized yet.
- **Baseline:** Windows x64, VS Code Desktop, direct Node 26.13.1, CJS first, overview/argument capture, local named-pipe candidate, TypeScript 5.9/6 adapter, and explicit exclusions for mutation/deep capture, workers/children, broad ESM/Node 24/22 and platform expansion.
- **Consequences:** Production implementation remains gated by the unresolved blockers in ADR-033 and `23-unresolved-risk-register.md`.
